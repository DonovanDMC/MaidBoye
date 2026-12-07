import { AuditLogActionTypes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLogEmbed } from "../util/Logging.ts";

import type { EmbedBuilder } from "@oceanicjs/builders";

export default defineEvent("guildBanRemove", async function guildBanRemoveEvent(guild, user) {
    await sendLogEmbed(this, guild, LogEvents.BAN_REMOVE, (): EmbedBuilder => makeEmbed(true).setTitle("Member Unbanned").setColor(Colors.green).addField("Member", `**${user.tag}** (<@${user.id}>)`, false),
        AuditLogActionTypes.MEMBER_BAN_REMOVE, entry => entry.targetID === user.id);
});
