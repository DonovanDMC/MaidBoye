import { InviteTargetTypes, type Invite } from "oceanic.js";

import { t } from "../i18n/index.ts";

import { enumName } from "./Names.ts";
import { ms } from "./Time.ts";

export function inviteInfo(invite: Invite | { channelID: string | null; code: string }): string {
    const lines = [`${t("logs.labels.channel")}: ${invite.channelID ? `<#${invite.channelID}>` : t("logs.values.unknownBold")}`, `${t("logs.labels.code")}: **${invite.code}**`];
    if (!("type" in invite)) return lines.join("\n");
    const user = (u: Invite["inviter"]): string => (u ? `**${u.tag}** (<@${u.id}>)` : t("logs.values.noneBold"));
    return [
        ...lines,
        `${t("logs.labels.inviter")}: ${invite.inviter === undefined ? t("logs.values.unknownBold") : user(invite.inviter)}`,
        `${t("logs.labels.expireAfter")}: **${!invite.maxAge ? t("logs.values.never") : ms(invite.maxAge * 1000, { words: true })}**`,
        `${t("logs.labels.maxUses")}: **${invite.maxUses === undefined || invite.maxUses === 0 ? t("logs.values.unlimited") : invite.maxUses}**`,
        `${t("logs.labels.targetApplication")}: **${invite.targetApplication?.name ?? t("logs.values.none")}**`,
        `${t("logs.labels.targetType")}: **${invite.targetType === undefined ? t("logs.values.none") : enumName(InviteTargetTypes, invite.targetType)}**`,
        `${t("logs.labels.targetUser")}: ${user(invite.targetUser)}`,
        `${t("logs.labels.temporary")}: **${invite.temporary ? "Yes" : "No"}**`,
    ].join("\n");
}
