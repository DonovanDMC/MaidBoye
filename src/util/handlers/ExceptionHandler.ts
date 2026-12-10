import Config from "../../config/Config.ts";
import { t } from "../../i18n/index.ts";
import { Colors } from "../Constants.ts";
import { makeEmbed } from "../Embeds.ts";
import { bugsinkLink, captureError } from "../ErrorReporting.ts";
import { getLogger } from "../Logger.ts";
import { readableConstant, truncate } from "../Strings.ts";

import { executeWebhook } from "./Webhooks.ts";

import type MaidBoye from "../../Client.ts";
import type { Shard } from "oceanic.js";

export type ErrorSource = "autocomplete" | "command" | "component" | "modal";

export async function handleError(client: MaidBoye, error: unknown, type: ErrorSource, context: string): Promise<string> {
    const id = captureError(error, type, context);
    const code = id === null ? `err.${Config.development ? "dev" : "none"}.${Date.now().toString(36)}` : `err.${id}`;
    getLogger(`Error Handler | ${code}`).error(error);
    getLogger(`Error Handler | ${code}`).error(context);
    if (Config.development) return code;
    const message = error instanceof Error ? error.message : String(error);
    const link = id === null ? null : bugsinkLink(id);
    await executeWebhook(client, "error", {
        embeds: makeEmbed(true)
            .setTitle(truncate(message || "Error", 100))
            .setDescription(truncate([`Source: **${readableConstant(type)}**`, "", `Code: ${link === null ? `\`${code}\`` : `[\`${code}\`](${link})`}`, context].join("\n"), 2000))
            .setColor(Colors.red)
            .toJSON(true),
    }).catch((err: unknown) => { getLogger("Error Handler").error("Failed to send the error webhook:", err); });
    return code;
}

const recentEvents = new Map<string, number>();
const REPEAT_WINDOW = 60_000;

/** Sends the client's warn and error events to the error webhook, the same message only once a minute */
export async function clientEventWebhook(client: MaidBoye, level: "warn" | "error", info: unknown, shard?: Shard, eventID: string | null = null): Promise<void> {
    if (Config.development) return;
    const text = info instanceof Error ? info.stack ?? `${info.name}: ${info.message}` : String(info);
    const now = Date.now();
    for (const [key, time] of recentEvents) if (now - time > REPEAT_WINDOW) recentEvents.delete(key);
    const key = `${level}:${text}`;
    if (recentEvents.has(key)) return;
    recentEvents.set(key, now);
    const link = eventID === null ? null : bugsinkLink(eventID);
    const embed = makeEmbed(true)
        .setTitle(t(`developer.clientEvent.${level}`))
        .setDescription(`${link === null ? "" : `[Bugsink](${link})\n`}\`\`\`\n${truncate(text, 3800)}\n\`\`\``)
        .setColor(level === "warn" ? Colors.gold : Colors.red);
    if (shard !== undefined) embed.setFooter(t("developer.clientEvent.shard", shard.id));
    await executeWebhook(client, "error", { embeds: embed.toJSON(true) })
        .catch((err: unknown) => { getLogger("Error Handler").error(`Failed to send the ${level} webhook:`, err); });
}
