import { AuditLogActionTypes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLogEmbed } from "../util/Logging.ts";
import { integrationInfo } from "../util/LogInfo.ts";

import type { EmbedBuilder } from "@oceanicjs/builders";

export default defineEvent("integrationCreate", async function integrationCreateEvent(guild, integration) {
    await sendLogEmbed(this, guild, LogEvents.INTEGRATION_CREATE, (): EmbedBuilder => makeEmbed(true).setTitle("Integration Created").setColor(Colors.green).addField("Integration Info", integrationInfo(integration), false),
        AuditLogActionTypes.INTEGRATION_CREATE, entry => entry.targetID === integration.id);
});
