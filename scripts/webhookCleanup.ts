// finds webhooks the bot made that nothing uses anymore, from before removing autoposting/logging cleaned them up
// run where the bot's database is, `bun scripts/webhookCleanup.ts` lists them, add `--delete` to delete them
// the list is kept for an hour so --delete doesn't list everything again, `--fresh` ignores it
// `--keep=<id>,<id>` leaves those webhooks alone
import { Client, DiscordRESTError, JSONErrorCodes, WebhookTypes } from "oceanic.js";

import Config from "../src/config/Config.ts";
import Webhook from "../src/db/Models/Webhook.ts";
import Redis from "../src/db/Redis.ts";

interface Found { channel: string | null; guild: string; guildName: string; id: string; name: string; token: string }
interface Results { found: Array<Found>; servers: number; skipped: Array<string> }

// it has the tokens, so it's encrypted with a key from the bot's token that never goes to redis
const CACHE_KEY = `webhook-cleanup:${Config.client.id}`, CACHE_TTL = 60 * 60;
const key = await crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new TextEncoder().encode("maidboye-webhook-cleanup"), info: new Uint8Array() },
    await crypto.subtle.importKey("raw", new TextEncoder().encode(Config.client.token), "HKDF", false, ["deriveKey"]),
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
);

async function encrypt(results: Results): Promise<string> {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(results))));
    return Buffer.concat([iv, data]).toString("base64");
}

// null if it can't be read, like after the token changes
async function decrypt(value: string): Promise<Results | null> {
    const raw = Buffer.from(value, "base64");
    try {
        return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.subarray(0, 12) }, key, raw.subarray(12)))) as Results;
    } catch {
        return null;
    }
}

const remove = process.argv.includes("--delete"), fresh = process.argv.includes("--fresh");
const keep = new Set(process.argv.find(arg => arg.startsWith("--keep="))?.slice(7).split(",").filter(Boolean));
// no gateway connection, only rest
const client = new Client({ auth: `Bot ${Config.client.token}` });

async function list(): Promise<Results> {
    const guilds: Array<{ id: string; name: string }> = [];
    for (let after: string | undefined; ;) {
        const page = await client.rest.oauth.getCurrentGuilds({ after, limit: 200 });
        guilds.push(...page);
        if (page.length < 200) break;
        after = page.at(-1)!.id;
    }
    console.log(`Checking ${guilds.length} servers`);
    const results: Results = { found: [], servers: guilds.length, skipped: [] };
    let checked = 0;
    const progress = (): void => { console.log(`Checked ${checked}/${guilds.length} servers (${Math.floor(checked / guilds.length * 100)}%), ${results.found.length} unused so far`); };
    // one request per server, so big lists take a while with rate limits
    const timer = setInterval(progress, 10_000);
    try {
        for (const guild of guilds) {
            await check(guild, results);
            checked++;
        }
    } finally {
        clearInterval(timer);
    }
    progress();
    return results;
}

async function check(guild: { id: string; name: string }, results: Results): Promise<void> {
    let hooks;
    try {
        hooks = await client.rest.webhooks.getForGuild(guild.id);
    } catch (err) {
        // needs Manage Webhooks, which we may not have everywhere
        if (err instanceof DiscordRESTError && ([JSONErrorCodes.INVALID_PERMISSIONS, JSONErrorCodes.MISSING_ACCESS] as Array<number>).includes(err.code)) {
            results.skipped.push(guild.id);
            return;
        }
        throw err;
    }
    for (const hook of hooks) {
        if (hook.type !== WebhookTypes.INCOMING || hook.applicationID !== Config.client.id || !hook.token || await Webhook.inUse(hook.id)) continue;
        results.found.push({ channel: hook.channelID, guild: guild.id, guildName: guild.name, id: hook.id, name: hook.name ?? "", token: hook.token });
    }
}

const stored = fresh ? null : await Redis.get(CACHE_KEY);
const cached = stored === null ? null : await decrypt(stored);
let results: Results;
if (cached === null) {
    results = await list();
    await Redis.send("SET", [CACHE_KEY, await encrypt(results), "EX", String(CACHE_TTL)]);
} else {
    results = cached;
    console.log(`Using the list from the last run (${results.servers} servers), pass --fresh to list again`);
}
if (!remove) console.log("Dry run, pass --delete to delete");

let deleted = 0;
for (const hook of results.found) {
    let status = "Unused";
    if (keep.has(hook.id)) status = "Kept";
    else if (remove) {
        // the list can be up to an hour old, so make sure it wasn't picked for something since
        if (await Webhook.inUse(hook.id)) status = "In use now, kept";
        else {
            try {
                await client.rest.webhooks.deleteToken(hook.id, hook.token);
                status = "Deleted";
                deleted++;
            } catch (err) {
                if (!(err instanceof DiscordRESTError && ([JSONErrorCodes.UNKNOWN_WEBHOOK, JSONErrorCodes.INVALID_WEBHOOK_TOKEN] as Array<number>).includes(err.code))) throw err;
                status = "Already gone";
            }
        }
    }
    console.log(`${status}: ${hook.id} "${hook.name}" in channel ${hook.channel ?? "?"} of ${hook.guildName} (${hook.guild})`);
}
// it's out of date once anything is deleted
if (remove) await Redis.del(CACHE_KEY);

console.log(`${results.found.length} unused${keep.size === 0 ? "" : `, ${results.found.filter(hook => keep.has(hook.id)).length} kept`}${remove ? `, ${deleted} deleted` : ""}. ${results.skipped.length} servers couldn't be checked without Manage Webhooks${results.skipped.length === 0 ? "" : `: ${results.skipped.join(", ")}`}`);
process.exit(0);
