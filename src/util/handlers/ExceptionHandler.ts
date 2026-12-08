import Config from "../../config/Config.ts";
import { Colors } from "../Constants.ts";
import { makeEmbed } from "../Embeds.ts";
import { bugsinkLink, captureError } from "../ErrorReporting.ts";
import { getLogger } from "../Logger.ts";
import { readableConstant, truncate } from "../Strings.ts";

import { executeWebhook } from "./Webhooks.ts";

import type MaidBoye from "../../Client.ts";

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
