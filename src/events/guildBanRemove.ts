import { AuditLogActionTypes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLogEmbed } from "../util/Logging.ts";

import type { EmbedBuilder } from "@oceanicjs/builders";

export default defineEvent("guildBanRemove", async function guildBanRemoveEvent(guild, user) {
    await sendLogEmbed(this, guild, LogEvents.BAN_REMOVE, (): EmbedBuilder => makeEmbed(true).setTitle(t("logs.titles.memberUnbanned")).setColor(Colors.green).addField(t("logs.titles.member"), `**${user.tag}** (<@${user.id}>)`, false),
        AuditLogActionTypes.MEMBER_BAN_REMOVE, entry => entry.targetID === user.id);
});
