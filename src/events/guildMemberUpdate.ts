import { AuditLogActionTypes, type EmbedOptions } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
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
        const embed = (...lines: Array<string>): EmbedOptions => makeEmbed(true).setTitle("Member Updated").setColor(Colors.gold).setDescription([`Member: **${member.tag}** (${member.mention})`, ...lines]).toJSON();
        const embeds: Array<EmbedOptions> = [];
        if (member.avatar !== oldMember.avatar) {
            const avatar = embed("This member changed their server avatar.", "", `${member.avatar === null ? "[Avatar Removed]" : `[New Avatar](${member.avatarURL()})`} ([global](${member.user.avatarURL()}))`);
            if (member.avatar !== null) avatar.image = { url: member.avatarURL() };
            embeds.push(avatar);
        }
        if (member.nick !== oldMember.nick) {
            embeds.push(makeEmbed(true, undefined, embed("This member changed their nickname.")).addField("Old Nickname", oldMember.nick ?? "[NONE]", false).addField("New Nickname", member.nick ?? "[NONE]", false).toJSON());
        }
        const roleName = (id: string): string => member.guild.roles.get(id)?.name ?? id;
        const added = member.roles.filter(role => !oldMember.roles.includes(role)), removed = oldMember.roles.filter(role => !member.roles.includes(role));
        if (added.length !== 0 || removed.length !== 0) {
            embeds.push(embed("This member's roles were updated.", "", "**Changes**:", "```diff", ...added.map(role => `+ ${roleName(role)}`), ...removed.map(role => `- ${roleName(role)}`), "```"));
        }
        const until = member.communicationDisabledUntil?.getTime() ?? null;
        if (until !== oldMember.communicationDisabledUntil) {
            embeds.push(until === null ? embed("This member's timeout was removed.") : embed("This member was timed out.", `Expires At: ${discordTime(until, "f")}`));
        }
        if (!member.pending && oldMember.pending) embeds.push(embed("This member passed the welcome gate."));
        if (member.deaf !== oldMember.deaf) embeds.push(embed(`This member was ${member.deaf ? "deafened" : "undeafened"}.`));
        if (member.mute !== oldMember.mute) embeds.push(embed(`This member was ${member.mute ? "muted" : "unmuted"}.`));
        if (member.premiumSince !== null && oldMember.premiumSince === null) embeds.push(embed("This member boosted the server."));
        if (member.premiumSince === null && oldMember.premiumSince !== null) embeds.push(embed("This member stopped boosting the server."));
        if (embeds.length === 0) return null;

        const rolesChanged = added.length !== 0 || removed.length !== 0;
        const [updateEntry, rolesEntry] = await Promise.all([
            embeds.length > (rolesChanged ? 1 : 0) ? findAuditLogEntry(member.guild, AuditLogActionTypes.MEMBER_UPDATE, entry => entry.targetID === member.id) : null,
            rolesChanged ? findAuditLogEntry(member.guild, AuditLogActionTypes.MEMBER_ROLE_UPDATE, entry => entry.targetID === member.id) : null,
        ]);
        embeds.push(...[blameEmbed("Member Update: Blame", updateEntry), blameEmbed("Member Roles Update: Blame", rolesEntry)].filter(embed => embed !== null));
        return { embeds };
    });
});
