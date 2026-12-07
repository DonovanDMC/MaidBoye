import { emojis } from "./Constants.ts";
import { discordTime } from "./Moderation.ts";
import { memberFlags, userBadges } from "./Names.ts";

import type { Member, User } from "oceanic.js";

const dot = emojis.default.dot;

export function memberInfo(target: Member | User): string {
    const member = "guildID" in target ? target : null;
    const badges = userBadges(target), flags = member ? memberFlags(member) : [];
    return [
        `User: **${target.tag}** (<@${target.id}>)`,
        ...(member?.nick ? [`Nickname: **${member.nick}**`] : []),
        ...(member && member.roles.length !== 0 ? [`Roles: ${member.roles.map(role => `<@&${role}>`).join(" ")}`] : []),
        `Created At: ${discordTime(target.createdAt, "f")}`,
        ...(member?.joinedAt ? [`Joined At: ${discordTime(member.joinedAt, "f")}`] : []),
        ...(member ? [`Pending: **${member.pending ? "Yes" : "No"}**`] : []),
        ...(badges.length === 0 ? [] : ["", "**Badges**:", ...badges.map(badge => `${dot} ${badge}`)]),
        ...(flags.length === 0 ? [] : ["", "**Flags**:", ...flags.map(flag => `${dot} ${flag}`)]),
    ].join("\n");
}
