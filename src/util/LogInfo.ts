import {
    AutoModerationActionTypes,
    AutoModerationEventTypes,
    AutoModerationKeywordPresetTypes,
    AutoModerationTriggerTypes,
    ChannelTypes,
    GuildScheduledEventEntityTypes,
    GuildScheduledEventPrivacyLevels,
    GuildScheduledEventStatuses,
    IntegrationExpireBehaviors,
    StageInstancePrivacyLevels,
} from "oceanic.js";

import { t } from "../i18n/index.ts";

import { emojis } from "./Constants.ts";
import { discordTime } from "./Moderation.ts";
import { enumName } from "./Names.ts";
import { ms } from "./Time.ts";

import type MaidBoye from "../Client.ts";
import type { AnyGuildChannelWithoutThreads, AnyThreadChannel, AutoModerationAction, AutoModerationRule, GuildScheduledEvent, Integration, Role, StageInstance } from "oceanic.js";

export const yesNo = (value: boolean): string => (value ? t("logs.yes") : t("logs.no"));
export const hex = (color: number): string => (color === 0 ? t("logs.values.noneBracket") : `#${color.toString(16).padStart(6, "0").toUpperCase()}`);
export const permissionsLink = (permissions: bigint | string): string => `[${permissions}](https://discordapi.com/permissions.html#${permissions})`;

export function channelInfo(channel: AnyGuildChannelWithoutThreads): string {
    return [
        `${t("logs.labels.name")}: **${channel.name}**`,
        `${t("logs.labels.type")}: **${enumName(ChannelTypes, channel.type)}**`,
        `${t("logs.labels.parent")}: ${channel.parentID === null ? t("logs.values.noneBracketBold") : `<#${channel.parentID}>`}`,
        `${t("logs.labels.nsfw")}: **${"nsfw" in channel ? yesNo(channel.nsfw) : t("logs.values.na")}**`,
        `${t("logs.labels.slowmode")}: **${"rateLimitPerUser" in channel && channel.rateLimitPerUser !== 0 ? ms(channel.rateLimitPerUser * 1000, { words: true }) : t("logs.values.none")}**`,
    ].join("\n");
}

export async function roleManagedBy(client: MaidBoye, role: Role, tags = role.tags): Promise<string> {
    if (tags.botID !== undefined) return t("logs.managedBy.bot", (await client.getUser(tags.botID))?.tag ?? tags.botID);
    if (tags.integrationID !== undefined) return t("logs.managedBy.integration", role.guild.integrations.get(tags.integrationID)?.name ?? tags.integrationID);
    if (tags.premiumSubscriber) return t("logs.managedBy.booster");
    if (tags.guildConnections) return t("logs.managedBy.linked");
    if (tags.subscriptionListingID !== undefined) return t("logs.managedBy.subscription", yesNo(tags.availableForPurchase));
    return t("logs.values.unknown");
}

export async function roleInfo(client: MaidBoye, role: Role): Promise<string> {
    return [
        `${t("logs.labels.name")}: **${role.name}**`,
        `${t("logs.labels.color")}: **${hex(role.colors.primaryColor)}**`,
        `${t("logs.labels.hoisted")}: **${yesNo(role.hoist)}**`,
        `${t("logs.labels.managed")}: **${role.managed ? `Yes - ${await roleManagedBy(client, role)}` : "No"}**`,
        `${t("logs.labels.mentionable")}: **${yesNo(role.mentionable)}**`,
        `${t("logs.labels.permissions")}: ${permissionsLink(role.permissions.allow)}`,
        `${t("logs.labels.position")}: **${role.position}**`,
    ].join("\n");
}

export function stageInfo(stage: StageInstance): string {
    return [
        `${t("logs.labels.channel")}: <#${stage.channelID}>`,
        `${t("logs.labels.privacyLevel")}: **${enumName(StageInstancePrivacyLevels, stage.privacyLevel)}**`,
        `${t("logs.labels.scheduledEvent")}: ${stage.scheduledEventID === null ? t("logs.values.noneBold") : `**${stage.scheduledEvent?.name ?? t("logs.values.unknownName")}** (${stage.scheduledEventID})`}`,
        `${t("logs.labels.topic")}: **${stage.topic}**`,
    ].join("\n");
}

export function scheduledEventInfo(event: GuildScheduledEvent): string {
    return [
        `${t("logs.labels.name")}: **${event.name}**`,
        `${t("logs.labels.channel")}: ${event.channelID === null ? t("logs.values.naBold") : `<#${event.channelID}>`}`,
        `${t("logs.labels.description")}: **${event.description ?? t("logs.values.none")}**`,
        `${t("logs.labels.location")}: **${event.entityMetadata?.location ?? t("logs.values.none")}**`,
        `${t("logs.labels.entityType")}: **${enumName(GuildScheduledEventEntityTypes, event.entityType)}**`,
        `${t("logs.labels.privacyLevel")}: **${enumName(GuildScheduledEventPrivacyLevels, event.privacyLevel)}**`,
        `${t("logs.labels.scheduledStartTime")}: ${discordTime(event.scheduledStartTime, "f")}`,
        `${t("logs.labels.scheduledEndTime")}: ${event.scheduledEndTime === null ? t("logs.values.noneBold") : discordTime(event.scheduledEndTime, "f")}`,
        `${t("logs.labels.status")}: **${enumName(GuildScheduledEventStatuses, event.status)}**`,
    ].join("\n");
}

export function integrationInfo(integration: Integration): string {
    return [
        `${t("logs.labels.account")}: **${integration.account.name}**`,
        `${t("logs.labels.enableEmoticons")}: **${yesNo(integration.enableEmoticons)}**`,
        `${t("logs.labels.enabled")}: **${yesNo(integration.enabled)}**`,
        `${t("logs.labels.expireBehavior")}: **${integration.expireBehavior === undefined ? t("logs.values.none") : enumName(IntegrationExpireBehaviors, integration.expireBehavior)}**`,
        `${t("logs.labels.expireGracePeriod")}: **${integration.expireGracePeriod === undefined ? t("logs.values.none") : t("logs.days", integration.expireGracePeriod)}**`,
        `${t("logs.labels.name")}: **${integration.name}**`,
        `${t("logs.labels.revoked")}: **${yesNo(integration.revoked)}**`,
        `${t("logs.labels.role")}: ${integration.roleID ? `<@&${integration.roleID}>` : t("logs.values.noneBold")}`,
        `${t("logs.labels.scopes")}: **${integration.scopes?.join("**, **") ?? t("logs.values.none")}**`,
        `${t("logs.labels.subscriberCount")}: **${integration.subscriberCount ?? 0}**`,
        `${t("logs.labels.syncedAt")}: ${integration.syncedAt ? discordTime(integration.syncedAt, "f") : t("logs.values.noneBold")}`,
    ].join("\n");
}

export function threadInfo(thread: AnyThreadChannel): string {
    const meta = thread.threadMetadata;
    return [
        `${t("logs.labels.name")}: **${thread.name}**`,
        `${t("logs.labels.owner")}: <@${thread.ownerID}>`,
        `${t("logs.labels.parent")}: <#${thread.parentID}>`,
        `${t("logs.labels.slowmode")}: **${thread.rateLimitPerUser === 0 ? t("logs.values.none") : ms(thread.rateLimitPerUser * 1000, { words: true })}**`,
        `${t("logs.labels.type")}: **${enumName(ChannelTypes, thread.type)}**`,
        "",
        t("logs.threadMetadata"),
        `${t("logs.labels.archiveTimestamp")}: ${discordTime(meta.archiveTimestamp, "f")}`,
        `${t("logs.labels.archived")}: **${yesNo(meta.archived)}**`,
        `${t("logs.labels.autoArchiveDuration")}: **${ms(meta.autoArchiveDuration * 60_000, { words: true })}**`,
        `${t("logs.labels.createTimestamp")}: ${meta.createTimestamp === null ? t("logs.values.unknownBold") : discordTime(meta.createTimestamp, "f")}`,
        `${t("logs.labels.locked")}: **${yesNo(meta.locked)}**`,
        `${t("logs.labels.invitable")}: **${"invitable" in meta ? yesNo(meta.invitable) : t("logs.values.na")}**`,
    ].join("\n");
}

export function automodAction(action: AutoModerationAction): string {
    const name = enumName(AutoModerationActionTypes, action.type);
    switch (action.type) {
        case AutoModerationActionTypes.SEND_ALERT_MESSAGE: return `${name} - <#${action.metadata.channelID}>`;
        case AutoModerationActionTypes.TIMEOUT: return `${name} - ${ms((action.metadata.durationSeconds ?? 0) * 1000, { words: true })}`;
        default: return name;
    }
}

export function automodRuleInfo(rule: AutoModerationRule): string {
    const trigger = [`**${enumName(AutoModerationTriggerTypes, rule.triggerType)}**`];
    const meta = rule.triggerMetadata;
    switch (rule.triggerType) {
        case AutoModerationTriggerTypes.KEYWORD: {
            trigger.push(...(meta.keywordFilter ?? []).map(keyword => `${emojis.default.dot} ${keyword}`));
            break;
        }
        case AutoModerationTriggerTypes.KEYWORD_PRESET: {
            const lines = [...(meta.presets ?? []).map(preset => `- ${enumName(AutoModerationKeywordPresetTypes, preset)}`), ...(meta.allowList ?? []).map(keyword => `+ ${keyword}`)];
            trigger.push("```diff", ...(lines.length === 0 ? [t("logs.values.noConfig")] : lines), "```");
            break;
        }
        case AutoModerationTriggerTypes.MENTION_SPAM: {
            trigger.push(`${t("logs.labels.threshold")}: **${meta.mentionTotalLimit ?? 0}**`);
            break;
        }
    }
    return [
        `${t("logs.labels.name")}: **${rule.name}**`,
        `${t("logs.labels.enabled")}: **${yesNo(rule.enabled)}**`,
        `${t("logs.labels.creator")}: <@${rule.creatorID}>`,
        `${t("logs.labels.eventType")}: **${enumName(AutoModerationEventTypes, rule.eventType)}**`,
        `${t("logs.labels.exemptChannels")}: ${rule.exemptChannels.length === 0 ? t("logs.values.none") : rule.exemptChannels.map(channel => `<#${channel}>`).join(", ")}`,
        `${t("logs.labels.exemptRoles")}: ${rule.exemptRoles.length === 0 ? t("logs.values.none") : rule.exemptRoles.map(role => `<@&${role}>`).join(", ")}`,
        "Trigger:",
        ...trigger,
        "Actions:",
        ...rule.actions.map(action => `${emojis.default.dot} ${automodAction(action)}`),
    ].join("\n");
}
