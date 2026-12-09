import { DiscordRESTError, JSONErrorCodes, type Client } from "oceanic.js";

import Config from "../../config/Config.ts";
import { decrypt, encrypt } from "../../util/Encryption.ts";
import { getLogger } from "../../util/Logger.ts";
import DB from "../DB.ts";

export interface WebhookData {
    channel_id: string;
    created_at: Date;
    guild_id: string;
    id: string;
    kept: boolean;
    managed: boolean;
    token: string;
    updated_at: Date | null;
}

const log = getLogger("Webhooks");
const isGone = (err: unknown): boolean => err instanceof DiscordRESTError && ([JSONErrorCodes.UNKNOWN_WEBHOOK, JSONErrorCodes.INVALID_WEBHOOK_TOKEN] as Array<number>).includes(err.code);

// existing webhooks can be picked when setting things up, so one can be shared between all of these
const used = (): ReturnType<typeof DB.unsafe> => DB`EXISTS (SELECT 1 FROM autoposting WHERE webhook_id = webhooks.id)
    OR EXISTS (SELECT 1 FROM logevents WHERE webhook_id = webhooks.id)
    OR EXISTS (SELECT 1 FROM guilds WHERE modlog_webhook_id = webhooks.id OR welcome_webhook_id = webhooks.id)`;

export default class Webhook {
    static TABLE = "webhooks";
    channelID: string;
    guildID: string;
    id: string;
    // they chose to keep it, so it's never deleted
    kept: boolean;
    // if we made it, so it can be deleted once nothing uses it
    managed: boolean;
    token: string;
    constructor(data: WebhookData) {
        this.id = data.id;
        this.channelID = data.channel_id;
        this.guildID = data.guild_id;
        this.kept = data.kept;
        this.managed = data.managed;
        this.token = decrypt(data.token);
    }

    static async get(id: string): Promise<Webhook | null> {
        const [row] = await DB<Array<WebhookData>>`SELECT * FROM webhooks WHERE id = ${id}`;
        return row ? new Webhook(row) : null;
    }

    static async inUse(id: string): Promise<boolean> {
        const [row] = await DB<Array<{ used: boolean }>>`SELECT ${used()} AS used FROM webhooks WHERE id = ${id}`;
        // ones we don't track can't be used by anything
        return row?.used ?? false;
    }

    /** Deletes the webhook once nothing uses it, on discord too if we made it and they didn't keep it. Never throws */
    static async release(client: Client, id: string): Promise<boolean> {
        try {
            // kept ones stay, so the choice sticks if it's picked again
            const [row] = await DB<Array<WebhookData>>`SELECT * FROM webhooks WHERE id = ${id} AND NOT kept AND NOT (${used()})`;
            if (row === undefined) return false;
            const hook = new Webhook(row);
            let deleted = false;
            try {
                if (hook.managed) {
                    await client.rest.webhooks.deleteToken(hook.id, hook.token);
                    deleted = true;
                }
            } catch (err) {
                // kept so the hourly cleanup can try again
                if (!isGone(err)) throw err;
            }
            // something could have started using it since
            await DB`DELETE FROM webhooks WHERE id = ${id} AND NOT (${used()})`;
            if (deleted) log.debug(`Deleted the unused webhook ${id}`);
            return deleted;
        } catch (err) {
            log.warn(`Failed to clean up the webhook ${id}:`, err);
            return false;
        }
    }

    /** Retries the ones that couldn't be deleted when they stopped being used */
    static async releaseUnused(client: Client): Promise<number> {
        // ones saved in the last few minutes may still be getting set up
        const rows = await DB<Array<{ id: string }>>`SELECT id FROM webhooks WHERE NOT kept AND NOT (${used()}) AND COALESCE(updated_at, created_at) < CURRENT_TIMESTAMP(3) - INTERVAL '10 minutes'`;
        let deleted = 0;
        for (const { id } of rows) if (await this.release(client, id)) deleted++;
        return deleted;
    }

    /**
     * Saves one we're about to use. Made by us means we can delete it later, picked ones stay
     * unless we made those too, which discord tells us
     */
    static async save(hook: { applicationID: string | null; channelID: string | null; guildID: string | null; id: string; token?: string }, created: boolean): Promise<Webhook> {
        if (hook.token === undefined || hook.guildID === null || hook.channelID === null) throw new TypeError(`webhook ${hook.id} can't be saved without a token, guild and channel`);
        const managed = created || hook.applicationID === Config.client.id;
        const [row] = await DB<Array<WebhookData>>`INSERT INTO webhooks (id, guild_id, channel_id, token, managed)
            VALUES (${hook.id}, ${hook.guildID}, ${hook.channelID}, ${encrypt(hook.token)}, ${managed})
            ON CONFLICT (id) DO UPDATE SET channel_id = EXCLUDED.channel_id, token = EXCLUDED.token,
                managed = EXCLUDED.managed OR webhooks.managed, updated_at = CURRENT_TIMESTAMP(3)
            RETURNING *`;
        return new Webhook(row!);
    }

    /** For when they're asked if it should be deleted once it's not used */
    static async setKept(id: string, kept: boolean): Promise<void> {
        await DB`UPDATE webhooks SET kept = ${kept}, updated_at = CURRENT_TIMESTAMP(3) WHERE id = ${id}`;
    }

    /** For when discord says someone else made it */
    static async setManaged(id: string, managed: boolean): Promise<void> {
        await DB`UPDATE webhooks SET managed = ${managed}, updated_at = CURRENT_TIMESTAMP(3) WHERE id = ${id}`;
    }

    /** When it's moved to another channel */
    async setChannel(channel: string): Promise<void> {
        await DB`UPDATE webhooks SET channel_id = ${channel}, updated_at = CURRENT_TIMESTAMP(3) WHERE id = ${this.id}`;
        this.channelID = channel;
    }
}
