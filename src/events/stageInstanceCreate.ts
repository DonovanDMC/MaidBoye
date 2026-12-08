import { AuditLogActionTypes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLogEmbed } from "../util/Logging.ts";
import { stageInfo } from "../util/LogInfo.ts";

import type { EmbedBuilder } from "@oceanicjs/builders";

export default defineEvent("stageInstanceCreate", async function stageInstanceCreateEvent(stage) {
    await sendLogEmbed(this, stage.guild, LogEvents.STAGE_INSTANCE_CREATE, (): EmbedBuilder => makeEmbed(true).setTitle(t("logs.titles.stageInstanceCreated")).setColor(Colors.green).addField(t("logs.titles.stageInstanceInfo"), stageInfo(stage), false),
        AuditLogActionTypes.STAGE_INSTANCE_CREATE, entry => entry.targetID === stage.id);
});
