import { AuditLogActionTypes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLogEmbed } from "../util/Logging.ts";

import type { EmbedBuilder } from "@oceanicjs/builders";

export default defineEvent("guildBanAdd", async function guildBanAddEvent(guild, user) {
    await sendLogEmbed(this, guild, LogEvents.BAN_ADD, (): EmbedBuilder => makeEmbed(true).setTitle(t("logs.titles.memberBanned")).setColor(Colors.red).addField(t("logs.titles.member"), `**${user.tag}** (<@${user.id}>)`, false),
        AuditLogActionTypes.MEMBER_BAN_ADD, entry => entry.targetID === user.id);
});
