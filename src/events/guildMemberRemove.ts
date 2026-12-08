import { AuditLogActionTypes, Member } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { addBlame, findAuditLogEntry } from "../util/AuditLog.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLog } from "../util/Logging.ts";
import { memberInfo } from "../util/MemberInfo.ts";
import { sendWelcome } from "../util/Welcome.ts";

export default defineEvent("guildMemberRemove", async function guildMemberRemoveEvent(target, guild) {
    if (target instanceof Member) await sendWelcome(this, target, "leave");
    await sendLog(this, guild.id, LogEvents.MEMBER_REMOVE, () => ({
        embeds: makeEmbed(true).setTitle(t("logs.titles.memberLeft")).setColor(Colors.red).addField(t("logs.titles.memberInfo"), memberInfo(target), false).toJSON(true),
    }));
    await sendLog(this, guild.id, LogEvents.MEMBER_KICK, async () => {
        const entry = await findAuditLogEntry(guild, AuditLogActionTypes.MEMBER_KICK, e => e.targetID === target.id);
        if (entry === null) return null;
        return { embeds: addBlame(makeEmbed(true).setTitle(t("logs.titles.memberKicked")).setColor(Colors.orange).addField(t("logs.titles.memberInfo"), memberInfo(target), false), entry).toJSON(true) };
    });
});
