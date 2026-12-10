import Config from "../../config/Config.ts";

import type MaidBoye from "../../Client.ts";
import type { ExecuteWebhookOptions } from "oceanic.js";

export type WebhookName = "error" | "status" | "guilds" | "chat";

export async function executeWebhook(client: MaidBoye, name: WebhookName, data: ExecuteWebhookOptions): Promise<void> {
    const webhook = Config.webhooks[name];
    if (webhook === null) return;
    await client.rest.webhooks.execute(webhook.id, webhook.token, data);
}
