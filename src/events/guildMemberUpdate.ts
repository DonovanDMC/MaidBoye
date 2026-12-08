import { AuditLogActionTypes, type EmbedOptions } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { blameEmbed, findAuditLogEntry } from "../util/AuditLog.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLog } from "../util/Logging.ts";
import { discordTime } from "../util/Moderation.ts";
import { sendWelcome } from "../util/Welcome.ts";

export default defineEvent("guildMemberUpdate", async function guildMemberUpdateEvent(member, oldMember) {
    if (oldMember === null) return;
    if (!member.pending && oldMember.pending) await sendWelcome(this, member, "gate");

    await sendLog(this, member.guildID, LogEvents.MEMBER_UPDATE, async () => {
        const embed = (...lines: Array<string>): EmbedOptions => makeEmbed(true).setTitle(t("logs.titles.memberUpdated")).setColor(Colors.gold).setDescription([`${t("logs.labels.member")}: **${member.tag}** (${member.mention})`, ...lines]).toJSON();
        const embeds: Array<EmbedOptions> = [];
        if (member.avatar !== oldMember.avatar) {
            const avatar = embed(t("logs.member.avatar"), "", `${member.avatar === null ? t("logs.values.avatarRemoved") : `[${t("logs.newAvatar")}](${member.avatarURL()})`} ([${t("logs.global")}](${member.user.avatarURL()}))`);
            if (member.avatar !== null) avatar.image = { url: member.avatarURL() };
            embeds.push(avatar);
        }
        if (member.nick !== oldMember.nick) {
            embeds.push(makeEmbed(true, undefined, embed(t("logs.member.nickname"))).addField(t("logs.titles.oldNickname"), oldMember.nick ?? t("logs.values.noneBracket"), false).addField(t("logs.titles.newNickname"), member.nick ?? t("logs.values.noneBracket"), false).toJSON());
        }
        const roleName = (id: string): string => member.guild.roles.get(id)?.name ?? id;
        const added = member.roles.filter(role => !oldMember.roles.includes(role)), removed = oldMember.roles.filter(role => !member.roles.includes(role));
        if (added.length !== 0 || removed.length !== 0) {
            embeds.push(embed(t("logs.member.roles"), "", t("logs.member.changes"), "```diff", ...added.map(role => `+ ${roleName(role)}`), ...removed.map(role => `- ${roleName(role)}`), "```"));
        }
        const until = member.communicationDisabledUntil?.getTime() ?? null;
        if (until !== oldMember.communicationDisabledUntil) {
            embeds.push(until === null ? embed(t("logs.member.timeoutRemoved")) : embed(t("logs.member.timedOut"), `${t("logs.labels.expiresAt")}: ${discordTime(until, "f")}`));
        }
        if (!member.pending && oldMember.pending) embeds.push(embed(t("logs.member.passedGate")));
        if (member.deaf !== oldMember.deaf) embeds.push(embed(t("logs.member.deafened", member.deaf)));
        if (member.mute !== oldMember.mute) embeds.push(embed(t("logs.member.muted", member.mute)));
        if (member.premiumSince !== null && oldMember.premiumSince === null) embeds.push(embed(t("logs.member.boosted")));
        if (member.premiumSince === null && oldMember.premiumSince !== null) embeds.push(embed(t("logs.member.unboosted")));
        if (embeds.length === 0) return null;

        const rolesChanged = added.length !== 0 || removed.length !== 0;
        const [updateEntry, rolesEntry] = await Promise.all([
            embeds.length > (rolesChanged ? 1 : 0) ? findAuditLogEntry(member.guild, AuditLogActionTypes.MEMBER_UPDATE, entry => entry.targetID === member.id) : null,
            rolesChanged ? findAuditLogEntry(member.guild, AuditLogActionTypes.MEMBER_ROLE_UPDATE, entry => entry.targetID === member.id) : null,
        ]);
        embeds.push(...[blameEmbed(t("logs.titles.memberUpdateBlame"), updateEntry), blameEmbed(t("logs.titles.memberRolesUpdateBlame"), rolesEntry)].filter(embed => embed !== null));
        return { embeds };
    });
});
