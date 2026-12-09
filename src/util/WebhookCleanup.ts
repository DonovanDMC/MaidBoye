import { DiscordRESTError, JSONErrorCodes, type Client } from "oceanic.js";

import Config from "../config/Config.ts";
import DB from "../db/DB.ts";

import { getLogger } from "./Logger.ts";

const log = getLogger("WebhookCleanup");

// existing webhooks can be picked when setting things up, so one can be shared between all of these
export async function webhookInUse(id: string): Promise<boolean> {
    const [row] = await DB<Array<{ used: boolean }>>`SELECT EXISTS (SELECT 1 FROM autoposting WHERE webhook_id = ${id})
        OR EXISTS (SELECT 1 FROM logevents WHERE webhook_id = ${id})
        OR EXISTS (SELECT 1 FROM guilds WHERE modlog_webhook_id = ${id} OR welcome_webhook_id = ${id}) AS used`;
    return row!.used;
}

/** Deletes a webhook once nothing uses it anymore, but only if we made it. Never throws */
export async function releaseWebhook(client: Client, webhook: { id: string; token: string }): Promise<boolean> {
    try {
        if (await webhookInUse(webhook.id)) return false;
        const hook = await client.rest.webhooks.get(webhook.id, webhook.token);
        // someone else's webhook they picked for us to use, so it isn't ours to delete
        if (hook.applicationID !== Config.client.id) return false;
        await client.rest.webhooks.deleteToken(webhook.id, webhook.token);
        log.debug(`Deleted the unused webhook ${webhook.id}`);
        return true;
    } catch (err) {
        if (err instanceof DiscordRESTError && ([JSONErrorCodes.UNKNOWN_WEBHOOK, JSONErrorCodes.INVALID_WEBHOOK_TOKEN] as Array<number>).includes(err.code)) return false;
        log.warn(`Failed to clean up the webhook ${webhook.id}:`, err);
        return false;
    }
}
