import { AuditLogActionTypes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLogEmbed } from "../util/Logging.ts";
import { stageInfo } from "../util/LogInfo.ts";

import type { EmbedBuilder } from "@oceanicjs/builders";

export default defineEvent("stageInstanceDelete", async function stageInstanceDeleteEvent(stage) {
    await sendLogEmbed(this, stage.guild, LogEvents.STAGE_INSTANCE_DELETE, (): EmbedBuilder => makeEmbed(true).setTitle(t("logs.titles.stageInstanceDeleted")).setColor(Colors.red).addField(t("logs.titles.stageInstanceInfo"), stageInfo(stage), false),
        AuditLogActionTypes.STAGE_INSTANCE_DELETE, entry => entry.targetID === stage.id);
});
