import { AuditLogActionTypes, Integration } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLogEmbed } from "../util/Logging.ts";
import { integrationInfo } from "../util/LogInfo.ts";

import type { EmbedBuilder } from "@oceanicjs/builders";

export default defineEvent("integrationDelete", async function integrationDeleteEvent(guild, integration) {
    await sendLogEmbed(this, guild, LogEvents.INTEGRATION_DELETE, (): EmbedBuilder => makeEmbed(true).setTitle("Integration Deleted").setColor(Colors.red)
        .addField("Integration Info", integration instanceof Integration ? integrationInfo(integration) : `ID: \`${integration.id}\`\nNo other information is available.`, false),
    AuditLogActionTypes.INTEGRATION_DELETE, entry => entry.targetID === integration.id);
});
