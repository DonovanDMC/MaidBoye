import { t } from "../i18n/index.ts";

import { emojis } from "./Constants.ts";
import { discordTime } from "./Moderation.ts";
import { memberFlags, userBadges } from "./Names.ts";

import type { Member, User } from "oceanic.js";

const dot = emojis.default.dot;

export function memberInfo(target: Member | User): string {
    const member = "guildID" in target ? target : null;
    const badges = userBadges(target), flags = member ? memberFlags(member) : [];
    return [
        `${t("logs.labels.user")}: **${target.tag}** (<@${target.id}>)`,
        ...(member?.nick ? [`${t("logs.labels.nickname")}: **${member.nick}**`] : []),
        ...(member && member.roles.length !== 0 ? [`${t("logs.labels.roles")}: ${member.roles.map(role => `<@&${role}>`).join(" ")}`] : []),
        `${t("logs.labels.createdAt")}: ${discordTime(target.createdAt, "f")}`,
        ...(member?.joinedAt ? [`${t("logs.labels.joinedAt")}: ${discordTime(member.joinedAt, "f")}`] : []),
        ...(member ? [`${t("logs.labels.pending")}: **${member.pending ? "Yes" : "No"}**`] : []),
        ...(badges.length === 0 ? [] : ["", "**Badges**:", ...badges.map(badge => `${dot} ${badge}`)]),
        ...(flags.length === 0 ? [] : ["", "**Flags**:", ...flags.map(flag => `${dot} ${flag}`)]),
    ].join("\n");
}
