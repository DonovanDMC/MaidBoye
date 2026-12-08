import { EmbedBuilder } from "@oceanicjs/builders";

import Config from "../../config/Config.ts";
import { t } from "../../i18n/index.ts";
import { Colors, Icons } from "../Constants.ts";
import { getLogger } from "../Logger.ts";

import { executeWebhook } from "./Webhooks.ts";

import type MaidBoye from "../../Client.ts";

const COLORS = { Ready: Colors.green, Disconnect: Colors.red, Resume: Colors.gold };

export async function shardStatus(client: MaidBoye, id: number, status: keyof typeof COLORS): Promise<void> {
    if (Config.development) return;
    await executeWebhook(client, "status", {
        embeds: new EmbedBuilder()
            .setTitle(t(`developer.shards.${status}.title`))
            .setDescription(t(`developer.shards.${status}.body`, id))
            .setFooter(t("developer.shards.footer", id + 1, client.shards.size), Icons.bot)
            .setTimestamp(new Date().toISOString())
            .setColor(COLORS[status])
            .toJSON(true),
    }).catch((err: unknown) => { getLogger("ShardStatus").warn("Failed to send the status webhook:", err); });
}
