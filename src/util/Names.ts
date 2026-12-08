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
    BANNER: features.banner,
    COMMUNITY: features.community,
    DISCOVERABLE: features.discoverable,
    FEATURABLE: features.featurable,
    INVITE_SPLASH: features.inviteSplash,
    MEMBER_VERIFICATION_GATE_ENABLED: features.memberVerificationGateEnabled,
    MONETIZATION_ENABLED: features.monitizationEnabled,
    MORE_EMOJI: features.moreEmojis,
    MORE_EMOJIS: features.moreEmojis,
    MORE_STICKERS: features.moreStickers,
    NEW_THREAD_PERMISSIONS: features.newThreadPermissions,
    NEWS: features.news,
    PARTNERED: features.partnered,
    PREVIEW_ENABLED: features.previewEnabled,
    PREVIOUSLY_DISCOVERABLE: features.previouslyDiscoverable,
    PRIVATE_THREADS: features.privateThreads,
    ROLE_ICONS: features.roleIcons,
    ROLE_SUBSCRIPTIONS_ENABLED: features.roleSubscriptionsEnabled,
    SEVEN_DAY_THREAD_ARCHIVE: features.sevenDayThreadArchive,
    TEXT_IN_VOICE_ENABLED: features.textInVoiceEnabled,
    THREADS_ENABLED: features.threadsEnabled,
    THREE_DAY_THREAD_ARCHIVE: features.threeDayThreadArchive,
    TICKETED_EVENTS_ENABLED: features.ticketedEventsEnabled,
    VANITY_URL: features.vanityURL,
    VERIFIED: features.verified,
    VIP_REGIONS: features.vipRegions,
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
