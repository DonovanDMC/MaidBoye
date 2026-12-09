// moves the webhooks out of the tables using them into webhooks, encrypting their tokens on the way
// 1796821771876_webhooks_references.sql drops the old columns after
import { Client, DiscordRESTError, JSONErrorCodes } from "oceanic.js";

import Config from "../../src/config/Config.ts";
import DB from "../../src/db/DB.ts";
import { encrypt } from "../../src/util/Encryption.ts";

interface Source { channel: string | null; guild: string; id: string; managed: boolean; token: string | null }
export type Owner = boolean | "gone" | "failed";

/** If we made it, from the webhook itself */
export async function lookupOwner(client: Pick<Client, "rest">, id: string, token: string): Promise<Owner> {
    try {
        return (await client.rest.webhooks.get(id, token)).applicationID === Config.client.id;
    } catch (err) {
        if (err instanceof DiscordRESTError && ([JSONErrorCodes.UNKNOWN_WEBHOOK, JSONErrorCodes.INVALID_WEBHOOK_TOKEN] as Array<number>).includes(err.code)) return "gone";
        console.warn(`Couldn't look up the webhook ${id}:`, err);
        return "failed";
    }
}

export default async function fix(client?: Pick<Client, "rest">): Promise<void> {
    // these guesses at managed are only kept if discord can't be asked, anything unsure is left as not ours so it's never deleted
    const sources = [
        // the modlog and welcome had their own managed bits in settings (256 and 2048)
        ...await DB<Array<Source>>`SELECT modlog_webhook_id AS id, id AS guild, modlog_webhook_channel_id AS channel, modlog_webhook_token AS token, (settings & 256) != 0 AS managed
            FROM guilds WHERE modlog_webhook_id IS NOT NULL`,
        ...await DB<Array<Source>>`SELECT welcome_webhook_id AS id, id AS guild, welcome_webhook_channel_id AS channel, welcome_webhook_token AS token, (settings & 2048) != 0 AS managed
            FROM guilds WHERE welcome_webhook_id IS NOT NULL`,
        // autoposting could only use webhooks we made
        ...await DB<Array<Source>>`SELECT webhook_id AS id, guild_id AS guild, channel_id AS channel, webhook_token AS token, TRUE AS managed FROM autoposting`,
        // logging could use anyone's
        ...await DB<Array<Source>>`SELECT webhook_id AS id, guild_id AS guild, channel_id AS channel, webhook_token AS token, FALSE AS managed FROM logevents`,
    ];
    const webhooks = new Map<string, Source>();
    for (const source of sources) {
        // ones without a token or channel couldn't be posted to anyway, the modlog and welcome ones are turned off after
        if (source.token === null || source.channel === null) continue;
        const existing = webhooks.get(source.id);
        if (existing === undefined) webhooks.set(source.id, { ...source });
        // ours if anything says so
        else existing.managed ||= source.managed;
    }

    // empty databases like in ci don't have the token or encryption key, and don't need them
    if (webhooks.size === 0) return;
    client ??= new Client({ auth: `Bot ${Config.client.token}` });
    const counts: Record<"failed" | "gone" | "ours" | "theirs", number> = { ours: 0, theirs: 0, gone: 0, failed: 0 };
    let checked = 0;
    for (const hook of webhooks.values()) {
        const owner = await lookupOwner(client, hook.id, hook.token!);
        if (typeof owner === "boolean") hook.managed = owner;
        counts[owner === true ? "ours" : (owner === false ? "theirs" : owner)]++;
        // one request each, so it can take a while with rate limits
        if (++checked % 50 === 0) console.log(`Looked up ${checked}/${webhooks.size} webhooks`);
        await DB`INSERT INTO webhooks ${DB({ id: hook.id, guild_id: hook.guild, channel_id: hook.channel, token: encrypt(hook.token!), managed: hook.managed })}`;
    }
    console.log(`Moved ${webhooks.size} webhooks: ${counts.ours} ours, ${counts.theirs} someone else's, ${counts.gone} already deleted and ${counts.failed} couldn't be looked up`);
}
