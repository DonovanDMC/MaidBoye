// finds webhooks the bot made that nothing uses anymore, from before removing autoposting/logging cleaned them up
// run where the bot's database is, `bun scripts/webhookCleanup.ts` lists them, add `--delete` to delete them
import { Client, DiscordRESTError, JSONErrorCodes, WebhookTypes } from "oceanic.js";

import Config from "../src/config/Config.ts";
import { releaseWebhook, webhookInUse } from "../src/util/WebhookCleanup.ts";

const remove = process.argv.includes("--delete");
// no gateway connection, only rest
const client = new Client({ auth: `Bot ${Config.client.token}` });

const guilds: Array<{ id: string; name: string }> = [];
for (let after: string | undefined; ;) {
    const page = await client.rest.oauth.getCurrentGuilds({ after, limit: 200 });
    guilds.push(...page);
    if (page.length < 200) break;
    after = page.at(-1)!.id;
}
console.log(`Checking ${guilds.length} servers${remove ? "" : " (dry run, pass --delete to delete)"}`);

let found = 0, deleted = 0;
const skipped: Array<string> = [];
for (const guild of guilds) {
    let hooks;
    try {
        hooks = await client.rest.webhooks.getForGuild(guild.id);
    } catch (err) {
        // needs Manage Webhooks, which we may not have everywhere
        if (err instanceof DiscordRESTError && ([JSONErrorCodes.INVALID_PERMISSIONS, JSONErrorCodes.MISSING_ACCESS] as Array<number>).includes(err.code)) {
            skipped.push(guild.id);
            continue;
        }
        throw err;
    }
    for (const hook of hooks) {
        if (hook.type !== WebhookTypes.INCOMING || hook.applicationID !== Config.client.id || !hook.token || await webhookInUse(hook.id)) continue;
        found++;
        const done = remove && await releaseWebhook(client, { id: hook.id, token: hook.token });
        if (done) deleted++;
        console.log(`${done ? "Deleted" : "Unused"}: ${hook.id} "${hook.name ?? ""}" in channel ${hook.channelID ?? "?"} of ${guild.name} (${guild.id})`);
    }
}

console.log(`${found} unused, ${deleted} deleted. ${skipped.length} servers couldn't be checked without Manage Webhooks${skipped.length === 0 ? "" : `: ${skipped.join(", ")}`}`);
process.exit(0);
