import { EmbedBuilder } from "@oceanicjs/builders";

import Config from "../../config/Config.ts";
import { Colors, Icons } from "../Constants.ts";
import { getLogger } from "../Logger.ts";

import { executeWebhook } from "./Webhooks.ts";

import type MaidBoye from "../../Client.ts";

const COLORS = { Ready: Colors.green, Disconnect: Colors.red, Resume: Colors.gold };
const PAST = { Ready: "is ready", Disconnect: "disconnected", Resume: "resumed" };

export async function shardStatus(client: MaidBoye, id: number, status: keyof typeof COLORS): Promise<void> {
    if (Config.development) return;
    await executeWebhook(client, "status", {
        embeds: new EmbedBuilder()
            .setTitle(`Shard ${status}`)
            .setDescription(`Shard #${id} ${PAST[status]}.`)
            .setFooter(`Shard ${id + 1}/${client.shards.size}`, Icons.bot)
            .setTimestamp(new Date().toISOString())
            .setColor(COLORS[status])
            .toJSON(true),
    }).catch((err: unknown) => { getLogger("ShardStatus").warn("Failed to send the status webhook:", err); });
}
