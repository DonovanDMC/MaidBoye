import { type AnyGuildInteraction, type AnyPrivateInteraction, ChannelTypes, GuildMemberFlags, type Member, type PermissionName, Permissions, type User, UserFlags } from "oceanic.js";

import Config from "../config/Config.ts";

import { getFlags } from "./Bits.ts";
import { inGuild } from "./cmd/Command.ts";
import { emojis } from "./Constants.ts";
import { readableConstant } from "./Strings.ts";

// only names that add something are listed, anything else gets a readable version of its constant,
// so values discord adds later still show up properly

export const PermissionsByValue = {
    [String(Permissions.CREATE_INSTANT_INVITE)]: "Create Instant Invite",
    [String(Permissions.KICK_MEMBERS)]: "Kick Members",
    [String(Permissions.BAN_MEMBERS)]: "Ban Members",
    [String(Permissions.ADMINISTRATOR)]: "Administrator",
    [String(Permissions.MANAGE_CHANNELS)]: "Manage Channels",
    [String(Permissions.MANAGE_GUILD)]: "Manage Server",
    [String(Permissions.ADD_REACTIONS)]: "Add Reactions",
    [String(Permissions.VIEW_AUDIT_LOG)]: "View Audit Log",
    [String(Permissions.PRIORITY_SPEAKER)]: "Priority Speaker",
    [String(Permissions.STREAM)]: "Go Live",
    [String(Permissions.VIEW_CHANNEL)]: "View Channel",
    [String(Permissions.SEND_MESSAGES)]: "Send Messages",
    [String(Permissions.SEND_TTS_MESSAGES)]: "Send Text To Speech Messages",
    [String(Permissions.MANAGE_MESSAGES)]: "Manage Messages",
    [String(Permissions.EMBED_LINKS)]: "Embed Links",
    [String(Permissions.ATTACH_FILES)]: "Attach Files",
    [String(Permissions.READ_MESSAGE_HISTORY)]: "Read Message History",
    [String(Permissions.MENTION_EVERYONE)]: "Mention @\u200Beveryone, @\u200Bhere, and All Roles",
    [String(Permissions.USE_EXTERNAL_EMOJIS)]: "Use External Emojis",
    [String(Permissions.VIEW_GUILD_INSIGHTS)]: "View Server Insights",
    [String(Permissions.CONNECT)]: "Connect",
    [String(Permissions.SPEAK)]: "Speak",
    [String(Permissions.MUTE_MEMBERS)]: "Mute Members",
    [String(Permissions.DEAFEN_MEMBERS)]: "Deafen Members",
    [String(Permissions.MOVE_MEMBERS)]: "Move Members",
    [String(Permissions.USE_VAD)]: "Use Voice Activity Detection",
    [String(Permissions.CHANGE_NICKNAME)]: "Change Nickname",
    [String(Permissions.MANAGE_NICKNAMES)]: "Manage Nicknames",
    [String(Permissions.MANAGE_ROLES)]: "Manage Roles",
    [String(Permissions.MANAGE_WEBHOOKS)]: "Manage Webhooks",
    [String(Permissions.MANAGE_GUILD_EXPRESSIONS)]: "Manage Guild Expressions",
    [String(Permissions.USE_APPLICATION_COMMANDS)]: "Use Application Commands",
    [String(Permissions.REQUEST_TO_SPEAK)]: "Request To Speak",
    [String(Permissions.MANAGE_EVENTS)]: "Manage Events",
    [String(Permissions.MANAGE_THREADS)]: "Manage Threads",
    [String(Permissions.CREATE_PUBLIC_THREADS)]: "Create Public Threads",
    [String(Permissions.CREATE_PRIVATE_THREADS)]: "Create Private Threads",
    [String(Permissions.USE_EXTERNAL_STICKERS)]: "Use External Stickers",
    [String(Permissions.SEND_MESSAGES_IN_THREADS)]: "Send Messages In Threads",
    [String(Permissions.USE_EMBEDDED_ACTIVITIES)]: "Use Embedded Activities",
    [String(Permissions.MODERATE_MEMBERS)]: "Moderate Members",
    [String(Permissions.VIEW_CREATOR_MONETIZATION_ANALYTICS)]: "View Creator Monetization Analytics",
    [String(Permissions.USE_SOUNDBOARD)]: "Use Soundboard",
    [String(Permissions.CREATE_GUILD_EXPRESSIONS)]: "Create Guild Expressions",
    [String(Permissions.CREATE_EVENTS)]: "Create Events",
    [String(Permissions.USE_EXTERNAL_SOUNDS)]: "Use External Sounds",
    [String(Permissions.SEND_VOICE_MESSAGES)]: "Send Voice Messages",
};
export const PermissionsByName = Object.fromEntries(Object.entries(Permissions).map(([name, value]) => [name, PermissionsByValue[String(value)] ?? readableConstant(name)])) as Record<PermissionName, string>;

export function interactionGuildName(interaction: AnyGuildInteraction | AnyPrivateInteraction): string {
    // interaction.guild throws when it isn't cached
    if (inGuild(interaction)) return interaction.client.guilds.get(interaction.guildID)?.name ?? interaction.guildID;
    return interaction.channel?.type === ChannelTypes.GROUP_DM ? "Group DM" : "DM";
}

export function interactionChannelName(interaction: AnyGuildInteraction | AnyPrivateInteraction): string {
    const channel = interaction.channel;
    if (channel === undefined || !("name" in channel)) return "DM";
    return channel.type === ChannelTypes.GROUP_DM ? "Group DM" : channel.name;
}

const { badges, serverFeatures: features } = emojis;

const UserFlagNames: Partial<Record<keyof typeof UserFlags, string>> = {
    STAFF: `${badges.staff} Discord Staff`,
    PARTNER: `${badges.partner} Discord Partner`,
    HYPESQUAD: `${badges.hypesquad} Hypesquad`,
    BUG_HUNTER_LEVEL_1: `${badges.bugHunterLevel1} Bug Hunter Level 1`,
    HYPESQUAD_BRAVERY: `${badges.hypesquadBravery} Hypesquad Bravery`,
    HYPESQUAD_BRILLIANCE: `${badges.hypesquadBrilliance} Hypesquad Brilliance`,
    HYPESQUAD_BALANCE: `${badges.hypesquad_balance} Hypesquad Balance`,
    EARLY_SUPPORTER: `${badges.premiumEarlySupporter} Premium Early Supporter`,
    PSEUDO_TEAM_USER: `${badges.teamPsuedoUser} Team Pseudo User`,
    SYSTEM: `${badges.system} System`,
    BUG_HUNTER_LEVEL_2: `${badges.bugHunterLevel2} Bug Hunter Level 2`,
    VERIFIED_BOT: `${badges.verifiedBot} Verified Bot`,
    VERIFIED_DEVELOPER: `${badges.verifiedDeveloper} Verified Bot Developer`,
    CERTIFIED_MODERATOR: `${badges.certifiedModerator} Certified Moderator`,
    BOT_HTTP_INTERACTIONS: `${badges.botHTTPInteractions} HTTP Interactions Bot`,
    SPAMMER: `${badges.spammer} Spammer`,
    ACTIVE_DEVELOPER: `${badges.activeDeveloper} Active Developer`,
    MFA_SMS: "MFA SMS",
};

const GuildFeatureNames: Partial<Record<string, string>> = {
    ANIMATED_BANNER: `${features.animatedBanner} Animated Banner`,
    ANIMATED_ICON: `${features.animatedIcon} Animated Icon`,
    BANNER: `${features.banner} Banner`,
    COMMUNITY: `${features.community} Community`,
    COMMUNITY_EXP_LARGE_GATED: "Community Exp (Large Gated)",
    COMMUNITY_EXP_LARGE_UNGATED: "Community Exp (Large Ungated)",
    COMMUNITY_EXP_MEDIUM: "Community Exp (Medium Gated)",
    DISCOVERABLE: `${features.discoverable} Discoverable`,
    FEATURABLE: `${features.featurable} Featurable`,
    GUILD_WEB_PAGE_VANITY_URL: "Guild Web Page Vanity URL",
    INVITE_SPLASH: `${features.inviteSplash} Invite Splash`,
    MEMBER_VERIFICATION_GATE_ENABLED: `${features.memberVerificationGateEnabled} Member Verification Gate Enabled`,
    MONETIZATION_ENABLED: `${features.monitizationEnabled} Monetization Enabled`,
    MORE_EMOJI: `${features.moreEmojis} More Emojis`,
    MORE_EMOJIS: `${features.moreEmojis} More Emojis`,
    MORE_STICKERS: `${features.moreStickers} More Stickers`,
    NEW_THREAD_PERMISSIONS: `${features.newThreadPermissions} New Thread Permissions`,
    NEWS: `${features.news} Announcement Channels (NEWS)`,
    PARTNERED: `${features.partnered} Partnered`,
    PREVIEW_ENABLED: `${features.previewEnabled} Preview Enabled`,
    PREVIOUSLY_DISCOVERABLE: `${features.previouslyDiscoverable} Previously Discoverable`,
    PRIVATE_THREADS: `${features.privateThreads} Private Threads`,
    ROLE_ICONS: `${features.roleIcons} Role Icons`,
    ROLE_SUBSCRIPTIONS_ENABLED: `${features.roleSubscriptionsEnabled} Role Subscriptions Enabled`,
    SEVEN_DAY_THREAD_ARCHIVE: `${features.sevenDayThreadArchive} Seven Day Thread Archive`,
    TEXT_IN_VOICE_ENABLED: `${features.textInVoiceEnabled} Text In Voice Enabled`,
    THREADS_ENABLED: `${features.threadsEnabled} Threads Enabled`,
    THREE_DAY_THREAD_ARCHIVE: `${features.threeDayThreadArchive} Three Day Thread Archive`,
    TICKETED_EVENTS_ENABLED: `${features.ticketedEventsEnabled} Ticketed Events Enabled`,
    VANITY_URL: `${features.vanityURL} Vanity URL`,
    VERIFIED: `${features.verified} Verified`,
    VIP_REGIONS: `${features.vipRegions} 384kbps Voice Bitrate`,
    WELCOME_SCREEN_ENABLED: `${features.welcomeScreenEnabled} Welcome Screen Enabled`,
};

const GuildMemberFlagNames: Partial<Record<keyof typeof GuildMemberFlags, string>> = {
    DID_REJOIN: "Rejoined",
    IS_GUEST: "Guest",
    AUTOMOD_QUARANTINED_USERNAME_OR_GUILD_NICKNAME: "Quarantined Username or Guild Nickname",
    AUTOMOD_QUARANTINED_BIO: "Quarantined Bio",
};

export function userFlagName(flag: keyof typeof UserFlags): string {
    return UserFlagNames[flag] ?? readableConstant(flag);
}

export function userBadges(user: User | Member): Array<string> {
    const badges = getFlags(UserFlags, user.publicFlags).map(userFlagName);
    if (Config.developers.includes(user.id)) badges.push(`${emojis.custom.don} MaidBoye Developer`);
    return badges;
}

export function memberFlags(member: Member): Array<string> {
    return getFlags(GuildMemberFlags, member.flags).map(memberFlagName);
}

export function guildFeatureName(feature: string): string {
    return GuildFeatureNames[feature] ?? readableConstant(feature);
}

export function memberFlagName(flag: keyof typeof GuildMemberFlags): string {
    return GuildMemberFlagNames[flag] ?? readableConstant(flag);
}

export function enumName<T extends Record<string, string | number>>(list: T, value: T[keyof T]): string {
    const name = (Object.entries(list) as Array<[string, unknown]>).find(([key, val]) => val === value && Number.isNaN(Number(key)))?.[0];
    if (name === undefined) return String(value);
    return ({ ELEVATED: "Required", NULL: "Default" } as Partial<Record<string, string>>)[name] ?? readableConstant(name);
}
