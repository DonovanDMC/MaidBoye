import { type AnyGuildInteraction, type AnyPrivateInteraction, ChannelTypes, GuildMemberFlags, type Member, type PermissionName, Permissions, type User, UserFlags } from "oceanic.js";

import Config from "../config/Config.ts";
import { findText, t } from "../i18n/index.ts";

import { getFlags } from "./Bits.ts";
import { inGuild } from "./cmd/Command.ts";
import { emojis } from "./Constants.ts";
import { readableConstant } from "./Strings.ts";

export const PermissionsByName = Object.fromEntries(Object.keys(Permissions).map(name => [name, findText(`names.permissions.${name}`) ?? readableConstant(name)])) as Record<PermissionName, string>;

export function interactionGuildName(interaction: AnyGuildInteraction | AnyPrivateInteraction): string {
    // interaction.guild throws when it isn't cached
    if (inGuild(interaction)) return interaction.client.guilds.get(interaction.guildID)?.name ?? interaction.guildID;
    return interaction.channel?.type === ChannelTypes.GROUP_DM ? t("names.groupDM") : t("names.dm");
}

export function interactionChannelName(interaction: AnyGuildInteraction | AnyPrivateInteraction): string {
    const channel = interaction.channel;
    if (channel === undefined || !("name" in channel)) return t("names.dm");
    return channel.type === ChannelTypes.GROUP_DM ? t("names.groupDM") : channel.name;
}

const { badges, serverFeatures: features } = emojis;

const UserFlagEmojis: Partial<Record<keyof typeof UserFlags, string>> = {
    STAFF: badges.staff,
    PARTNER: badges.partner,
    HYPESQUAD: badges.hypesquad,
    BUG_HUNTER_LEVEL_1: badges.bugHunterLevel1,
    HYPESQUAD_BRAVERY: badges.hypesquadBravery,
    HYPESQUAD_BRILLIANCE: badges.hypesquadBrilliance,
    HYPESQUAD_BALANCE: badges.hypesquad_balance,
    EARLY_SUPPORTER: badges.premiumEarlySupporter,
    PSEUDO_TEAM_USER: badges.teamPsuedoUser,
    SYSTEM: badges.system,
    BUG_HUNTER_LEVEL_2: badges.bugHunterLevel2,
    VERIFIED_BOT: badges.verifiedBot,
    VERIFIED_DEVELOPER: badges.verifiedDeveloper,
    CERTIFIED_MODERATOR: badges.certifiedModerator,
    BOT_HTTP_INTERACTIONS: badges.botHTTPInteractions,
    SPAMMER: badges.spammer,
    ACTIVE_DEVELOPER: badges.activeDeveloper,
};

const GuildFeatureEmojis: Partial<Record<string, string>> = {
    ANIMATED_BANNER: features.animatedBanner,
    ANIMATED_ICON: features.animatedIcon,
    APPLICATION_COMMAND_PERMISSIONS_V2: features.commandPermissionsV2,
    AUTO_MODERATION: features.autoModeration,
    BANNER: features.banner,
    BURST_REACTIONS: features.burstReactions,
    CHANNEL_ICON_EMOJIS_GENERATED: features.channelIconEmojis,
    COMMERCE: features.commerce,
    COMMUNITY: features.community,
    CREATOR_MONETIZABLE: features.creatorMonetizable,
    CREATOR_MONETIZABLE_PROVISIONAL: features.creatorMonetizableProvisional,
    CREATOR_STORE_PAGE: features.creatorStorePage,
    DEVELOPER_SUPPORT_SERVER: features.developerSupportServer,
    DISCOVERABLE: features.discoverable,
    DISCOVERABLE_DISABLED: features.discoverableDisabled,
    ENABLED_DISCOVERABLE_BEFORE: features.discoverableBefore,
    ENHANCED_ROLE_COLORS: features.enhancedRoleColors,
    FEATURABLE: features.featurable,
    GUESTS_ENABLED: features.guests,
    GUILD_ONBOARDING: features.onboarding,
    GUILD_ONBOARDING_EVER_ENABLED: features.onboarding,
    GUILD_ONBOARDING_HAS_PROMPTS: features.onboardingPrompts,
    GUILD_SERVER_GUIDE: features.serverGuide,
    HAS_DIRECTORY_ENTRY: features.directoryEntry,
    HUB: features.hub,
    INCREASED_THREAD_LIMIT: features.increasedThreadLimit,
    INVITES_DISABLED: features.invitesDisabled,
    INVITE_SPLASH: features.inviteSplash,
    LINKED_TO_HUB: features.linkedToHub,
    MEMBER_PROFILES: features.memberProfiles,
    MEMBER_VERIFICATION_GATE_ENABLED: features.memberVerificationGateEnabled,
    MONETIZATION_ENABLED: features.monitizationEnabled,
    MORE_EMOJI: features.moreEmojis,
    MORE_EMOJIS: features.moreEmojis,
    MORE_SOUNDBOARD: features.moreSoundboard,
    MORE_STICKERS: features.moreStickers,
    NEWS: features.news,
    NEW_THREAD_PERMISSIONS: features.newThreadPermissions,
    NON_COMMUNITY_RAID_ALERTS: features.raidAlerts,
    PARTNERED: features.partnered,
    PREVIEW_ENABLED: features.previewEnabled,
    PREVIOUSLY_DISCOVERABLE: features.previouslyDiscoverable,
    PRIVATE_THREADS: features.privateThreads,
    PRODUCTS_AVAILABLE_FOR_PURCHASE: features.productsPurchasable,
    PRUNE_REQUIRES_ADMIN: features.pruneRequiresAdmin,
    RAID_ALERTS_DISABLED: features.raidAlertsDisabled,
    RAID_ALERTS_ENABLED: features.raidAlerts,
    ROLE_ICONS: features.roleIcons,
    ROLE_SUBSCRIPTIONS_AVAILABLE_FOR_PURCHASE: features.roleSubscriptionsPurchasable,
    ROLE_SUBSCRIPTIONS_ENABLED: features.roleSubscriptionsEnabled,
    SEVEN_DAY_THREAD_ARCHIVE: features.sevenDayThreadArchive,
    SOUNDBOARD: features.soundboard,
    SUMMARIES_DISABLED_BY_USER: features.summariesDisabled,
    SUMMARIES_ENABLED: features.summaries,
    SUMMARIES_ENABLED_BY_USER: features.summaries,
    SUMMARIES_ENABLED_GA: features.summaries,
    SUMMARIES_OPT_OUT_EXPERIENCE: features.summariesDisabled,
    SUMMARIES_PAUSED: features.summariesPaused,
    TEXT_IN_STAGE_ENABLED: features.textInStage,
    TEXT_IN_VOICE_ENABLED: features.textInVoiceEnabled,
    THREADS_ENABLED: features.threadsEnabled,
    THREE_DAY_THREAD_ARCHIVE: features.threeDayThreadArchive,
    TICKETED_EVENTS_ENABLED: features.ticketedEventsEnabled,
    VANITY_URL: features.vanityURL,
    VERIFIED: features.verified,
    VIP_REGIONS: features.vipRegions,
    VOICE_IN_THREADS: features.voiceInThreads,
    WELCOME_SCREEN_ENABLED: features.welcomeScreenEnabled,
};

// so values discord adds later still show up properly
const named = (key: string, value: string, emoji?: string): string => `${emoji === undefined ? "" : `${emoji} `}${findText(key) ?? readableConstant(value)}`;

export function userFlagName(flag: keyof typeof UserFlags): string {
    return named(`names.userFlags.${flag}`, flag, UserFlagEmojis[flag]);
}

export function userBadges(user: User | Member): Array<string> {
    const badges = getFlags(UserFlags, user.publicFlags).map(userFlagName);
    if (Config.developers.includes(user.id)) badges.push(`${emojis.custom.don} ${t("names.developer")}`);
    return badges;
}

export function memberFlags(member: Member): Array<string> {
    return getFlags(GuildMemberFlags, member.flags).map(memberFlagName);
}

export function guildFeatureName(feature: string): string {
    return named(`names.guildFeatures.${feature}`, feature, GuildFeatureEmojis[feature]);
}

export function memberFlagName(flag: keyof typeof GuildMemberFlags): string {
    return named(`names.memberFlags.${flag}`, flag);
}

export function enumName<T extends Record<string, string | number>>(list: T, value: T[keyof T]): string {
    const name = (Object.entries(list) as Array<[string, unknown]>).find(([key, val]) => val === value && Number.isNaN(Number(key)))?.[0];
    if (name === undefined) return String(value);
    return findText(`names.enums.${name}`) ?? readableConstant(name);
}
