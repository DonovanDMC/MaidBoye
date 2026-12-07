import { AuditLogActionTypes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLogEmbed } from "../util/Logging.ts";
import { stageInfo } from "../util/LogInfo.ts";

import type { EmbedBuilder } from "@oceanicjs/builders";

export default defineEvent("stageInstanceDelete", async function stageInstanceDeleteEvent(stage) {
    await sendLogEmbed(this, stage.guild, LogEvents.STAGE_INSTANCE_DELETE, (): EmbedBuilder => makeEmbed(true).setTitle("Stage Instance Deleted").setColor(Colors.red).addField("Stage Instance Info", stageInfo(stage), false),
        AuditLogActionTypes.STAGE_INSTANCE_DELETE, entry => entry.targetID === stage.id);
});
