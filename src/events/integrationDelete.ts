import { AuditLogActionTypes, Integration } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLogEmbed } from "../util/Logging.ts";
import { integrationInfo } from "../util/LogInfo.ts";

import type { EmbedBuilder } from "@oceanicjs/builders";

export default defineEvent("integrationDelete", async function integrationDeleteEvent(guild, integration) {
    await sendLogEmbed(this, guild, LogEvents.INTEGRATION_DELETE, (): EmbedBuilder => makeEmbed(true).setTitle(t("logs.titles.integrationDeleted")).setColor(Colors.red)
        .addField(t("logs.titles.integrationInfo"), integration instanceof Integration ? integrationInfo(integration) : `${t("logs.labels.id")}: \`${integration.id}\`\n${t("logs.noMoreInfo")}`, false),
    AuditLogActionTypes.INTEGRATION_DELETE, entry => entry.targetID === integration.id);
});
