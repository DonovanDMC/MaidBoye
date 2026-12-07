import { InviteTargetTypes, type Invite } from "oceanic.js";

import { enumName } from "./Names.ts";
import { ms } from "./Time.ts";

export function inviteInfo(invite: Invite | { channelID: string | null; code: string }): string {
    const lines = [`Channel: ${invite.channelID ? `<#${invite.channelID}>` : "**Unknown**"}`, `Code: **${invite.code}**`];
    if (!("type" in invite)) return lines.join("\n");
    const user = (u: Invite["inviter"]): string => (u ? `**${u.tag}** (<@${u.id}>)` : "**None**");
    return [
        ...lines,
        `Inviter: ${invite.inviter === undefined ? "**Unknown**" : user(invite.inviter)}`,
        `Expire After: **${!invite.maxAge ? "Never" : ms(invite.maxAge * 1000, { words: true })}**`,
        `Max Uses: **${invite.maxUses === undefined || invite.maxUses === 0 ? "Unlimited" : invite.maxUses}**`,
        `Target Application: **${invite.targetApplication?.name ?? "None"}**`,
        `Target Type: **${invite.targetType === undefined ? "None" : enumName(InviteTargetTypes, invite.targetType)}**`,
        `Target User: ${user(invite.targetUser)}`,
        `Temporary: **${invite.temporary ? "Yes" : "No"}**`,
    ].join("\n");
}
