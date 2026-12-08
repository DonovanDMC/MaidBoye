import { AuditLogActionTypes, ThreadChannel } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLogEmbed } from "../util/Logging.ts";
import { threadInfo } from "../util/LogInfo.ts";

import type { EmbedBuilder } from "@oceanicjs/builders";

export default defineEvent("threadDelete", async function threadDeleteEvent(thread) {
    const guild = thread instanceof ThreadChannel ? thread.guild : thread.guild ?? (thread.guildID ? this.guilds.get(thread.guildID) : undefined);
    if (!guild) return;
    await sendLogEmbed(this, guild, LogEvents.THREAD_DELETE, (): EmbedBuilder => makeEmbed(true).setTitle(t("logs.titles.threadDeleted")).setColor(Colors.red)
        .addField(t("logs.titles.threadInfo"), thread instanceof ThreadChannel ? threadInfo(thread) : [`${t("logs.labels.id")}: \`${thread.id}\``, `${t("logs.labels.parent")}: <#${thread.parentID}>`, t("logs.noMoreInfo")].join("\n"), false),
    AuditLogActionTypes.THREAD_DELETE, entry => entry.targetID === thread.id);
});
