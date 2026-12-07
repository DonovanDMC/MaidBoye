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

import { emojis } from "./Constants.ts";
import { discordTime } from "./Moderation.ts";
import { enumName } from "./Names.ts";
import { ms } from "./Time.ts";

import type MaidBoye from "../Client.ts";
import type { AnyGuildChannelWithoutThreads, AnyThreadChannel, AutoModerationAction, AutoModerationRule, GuildScheduledEvent, Integration, Role, StageInstance } from "oceanic.js";

export const yesNo = (value: boolean): string => (value ? "Yes" : "No");
export const hex = (color: number): string => (color === 0 ? "[NONE]" : `#${color.toString(16).padStart(6, "0").toUpperCase()}`);
export const permissionsLink = (permissions: bigint | string): string => `[${permissions}](https://discordapi.com/permissions.html#${permissions})`;

export function channelInfo(channel: AnyGuildChannelWithoutThreads): string {
    return [
        `Name: **${channel.name}**`,
        `Type: **${enumName(ChannelTypes, channel.type)}**`,
        `Parent: ${channel.parentID === null ? "**[NONE]**" : `<#${channel.parentID}>`}`,
        `NSFW: **${"nsfw" in channel ? yesNo(channel.nsfw) : "N/A"}**`,
        `Slowmode: **${"rateLimitPerUser" in channel && channel.rateLimitPerUser !== 0 ? ms(channel.rateLimitPerUser * 1000, { words: true }) : "None"}**`,
    ].join("\n");
}

export async function roleManagedBy(client: MaidBoye, role: Role, tags = role.tags): Promise<string> {
    if (tags.botID !== undefined) return `Bot Permissions (${(await client.getUser(tags.botID))?.tag ?? tags.botID})`;
    if (tags.integrationID !== undefined) return `Integration (${role.guild.integrations.get(tags.integrationID)?.name ?? tags.integrationID})`;
    if (tags.premiumSubscriber) return "Nitro Booster";
    if (tags.guildConnections) return "Linked Role";
    if (tags.subscriptionListingID !== undefined) return `Subscription Role (Purchasable: ${yesNo(tags.availableForPurchase)})`;
    return "Unknown";
}

export async function roleInfo(client: MaidBoye, role: Role): Promise<string> {
    return [
        `Name: **${role.name}**`,
        `Color: **${hex(role.colors.primaryColor)}**`,
        `Hoisted: **${yesNo(role.hoist)}**`,
        `Managed: **${role.managed ? `Yes - ${await roleManagedBy(client, role)}` : "No"}**`,
        `Mentionable: **${yesNo(role.mentionable)}**`,
        `Permissions: ${permissionsLink(role.permissions.allow)}`,
        `Position: **${role.position}**`,
    ].join("\n");
}

export function stageInfo(stage: StageInstance): string {
    return [
        `Channel: <#${stage.channelID}>`,
        `Privacy Level: **${enumName(StageInstancePrivacyLevels, stage.privacyLevel)}**`,
        `Scheduled Event: ${stage.scheduledEventID === null ? "**None**" : `**${stage.scheduledEvent?.name ?? "Unknown Name"}** (${stage.scheduledEventID})`}`,
        `Topic: **${stage.topic}**`,
    ].join("\n");
}

export function scheduledEventInfo(event: GuildScheduledEvent): string {
    return [
        `Name: **${event.name}**`,
        `Channel: ${event.channelID === null ? "**N/A**" : `<#${event.channelID}>`}`,
        `Description: **${event.description ?? "None"}**`,
        `Location: **${event.entityMetadata?.location ?? "None"}**`,
        `Entity Type: **${enumName(GuildScheduledEventEntityTypes, event.entityType)}**`,
        `Privacy Level: **${enumName(GuildScheduledEventPrivacyLevels, event.privacyLevel)}**`,
        `Scheduled Start Time: ${discordTime(event.scheduledStartTime, "f")}`,
        `Scheduled End Time: ${event.scheduledEndTime === null ? "**None**" : discordTime(event.scheduledEndTime, "f")}`,
        `Status: **${enumName(GuildScheduledEventStatuses, event.status)}**`,
    ].join("\n");
}

export function integrationInfo(integration: Integration): string {
    return [
        `Account: **${integration.account.name}**`,
        `Enable Emoticons: **${yesNo(integration.enableEmoticons)}**`,
        `Enabled: **${yesNo(integration.enabled)}**`,
        `Expire Behavior: **${integration.expireBehavior === undefined ? "None" : enumName(IntegrationExpireBehaviors, integration.expireBehavior)}**`,
        `Expire Grace Period: **${integration.expireGracePeriod === undefined ? "None" : `${integration.expireGracePeriod} Day${integration.expireGracePeriod === 1 ? "" : "s"}`}**`,
        `Name: **${integration.name}**`,
        `Revoked: **${yesNo(integration.revoked)}**`,
        `Role: ${integration.roleID ? `<@&${integration.roleID}>` : "**None**"}`,
        `Scopes: **${integration.scopes?.join("**, **") ?? "None"}**`,
        `Subscriber Count: **${integration.subscriberCount ?? 0}**`,
        `Synced At: ${integration.syncedAt ? discordTime(integration.syncedAt, "f") : "**None**"}`,
    ].join("\n");
}

export function threadInfo(thread: AnyThreadChannel): string {
    const meta = thread.threadMetadata;
    return [
        `Name: **${thread.name}**`,
        `Owner: <@${thread.ownerID}>`,
        `Parent: <#${thread.parentID}>`,
        `Slowmode: **${thread.rateLimitPerUser === 0 ? "None" : ms(thread.rateLimitPerUser * 1000, { words: true })}**`,
        `Type: **${enumName(ChannelTypes, thread.type)}**`,
        "",
        "**Thread Metadata**",
        `Archive Timestamp: ${discordTime(meta.archiveTimestamp, "f")}`,
        `Archived: **${yesNo(meta.archived)}**`,
        `Auto Archive Duration: **${ms(meta.autoArchiveDuration * 60_000, { words: true })}**`,
        `Create Timestamp: ${meta.createTimestamp === null ? "**Unknown**" : discordTime(meta.createTimestamp, "f")}`,
        `Locked: **${yesNo(meta.locked)}**`,
        `Invitable: **${"invitable" in meta ? yesNo(meta.invitable) : "N/A"}**`,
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
            trigger.push("```diff", ...(lines.length === 0 ? ["No Config"] : lines), "```");
            break;
        }
        case AutoModerationTriggerTypes.MENTION_SPAM: {
            trigger.push(`Threshold: **${meta.mentionTotalLimit ?? 0}**`);
            break;
        }
    }
    return [
        `Name: **${rule.name}**`,
        `Enabled: **${yesNo(rule.enabled)}**`,
        `Creator: <@${rule.creatorID}>`,
        `Event Type: **${enumName(AutoModerationEventTypes, rule.eventType)}**`,
        `Exempt Channels: ${rule.exemptChannels.length === 0 ? "None" : rule.exemptChannels.map(channel => `<#${channel}>`).join(", ")}`,
        `Exempt Roles: ${rule.exemptRoles.length === 0 ? "None" : rule.exemptRoles.map(role => `<@&${role}>`).join(", ")}`,
        "Trigger:",
        ...trigger,
        "Actions:",
        ...rule.actions.map(action => `${emojis.default.dot} ${automodAction(action)}`),
    ].join("\n");
}
