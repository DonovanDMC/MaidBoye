import { ActivityTypes, OAuthHelper, OAuthScopes, type PermissionName, Permissions, type UpdatePresenceOptions } from "oceanic.js";

import { t } from "../i18n/index.ts";

export const YiffTypes = ["gay", "straight", "lesbian", "gynomorph", "andromorph"] as const;
export type YiffType = typeof YiffTypes[number];
export const E621ThumbnailTypes = ["none", "image"] as const;
export type E621ThumbnailType = typeof E621ThumbnailTypes[number];

export const Colors = {
    bot: 0xA7A4AA,
    gold: 0xFFD700,
    orange: 0xFFA500,
    red: 0xDC143C,
    green: 0x008000,
    white: 0xFFFFFF,
    black: 0x000000,
    brown: 0x8B4513,
    pink: 0xFFC0CB,
    hotPink: 0xFF69B4,
    deepPink: 0xFF1493,
    violet: 0xEE82EE,
    magenta: 0xFF00FF,
    darkViolet: 0x9400D3,
    purple: 0x800080,
    indigo: 0x4B0082,
    maroon: 0x800000,
    cyan: 0x00FFFF,
    teal: 0x008080,
    blue: 0x0000FF,
    yellow: 0xFFD700,
};

export function randomColor(): number {
    return Math.floor(Math.random() * 0xFFFFFF);
}

export const Icons = {
    bot: "https://i.maid.gay/icon.png",
    botSauce: "https://e621.net/posts/2907560",
    dev: "https://furry.cool/icon",
    devSauce: "https://furry.cool/sauce",
    none: "https://assets.maid.gay/noicon.png",
    bap: "https://assets.maid.gay/bap.gif",
    bellyrub: "https://assets.maid.gay/bellyrub.gif",
};

export const Links = {
    discord: "https://discord.gg/8p5A5DVgXK",
    web: "https://maid.gay",
    privacyPolicy: "https://maid.gay/privacy",
    invite: "https://api.maid.gay/links/invite",
    inviteRedirectURI: "https://api.maid.gay/links/invite/done",
    dev: "https://furry.cool",
    twitter: "https://twitter.com/MaidBoye",
    donation: "https://ko-fi.com/MaidBoye",
};

// image credit: Raypop#2504 (https://discord.com/users/392445132068093954)
export const EightBallAnswers = ["Neutral1", "Neutral2", "Neutral3", "Positive1", "Positive2", "Positive3", "Negative1", "Negative2", "Negative3"]
    .map(name => `https://assets.maid.gay/8Ball/${name}.png`);

export const InvitePermissionsList: Array<PermissionName> = [
    "KICK_MEMBERS",
    "BAN_MEMBERS",
    "ADMINISTRATOR",
    "MANAGE_CHANNELS",
    "MANAGE_GUILD",
    "VIEW_AUDIT_LOG",
    "VIEW_CHANNEL",
    "SEND_MESSAGES",
    "MANAGE_MESSAGES",
    "EMBED_LINKS",
    "ATTACH_FILES",
    "READ_MESSAGE_HISTORY",
    "USE_EXTERNAL_EMOJIS",
    "MUTE_MEMBERS",
    "DEAFEN_MEMBERS",
    "MOVE_MEMBERS",
    "MANAGE_ROLES",
    "MANAGE_WEBHOOKS",
    "MANAGE_GUILD_EXPRESSIONS",
    "MANAGE_EVENTS",
    "MANAGE_THREADS",
    "SEND_MESSAGES_IN_THREADS",
    "MODERATE_MEMBERS",
    "ADD_REACTIONS",
    "USE_APPLICATION_COMMANDS",
    "CREATE_PUBLIC_THREADS",
    "CREATE_PRIVATE_THREADS",
];
export const InvitePermissions = InvitePermissionsList.reduce((a, b) => a | Permissions[b], 0n);

/** Discord's own invite link. It comes back to /links/invite/done with the state, see src/api/routes/links.tsx */
export function discordInviteURL(clientID: string, state: string, guild?: string): string {
    return OAuthHelper.constructURL({
        clientID,
        guildID: guild,
        permissions: String(InvitePermissions),
        redirectURI: Links.inviteRedirectURI,
        responseType: "code",
        scopes: [OAuthScopes.BOT, OAuthScopes.APPLICATIONS_COMMANDS, OAuthScopes.IDENTIFY],
        state,
    });
}

export const ModeratorPermissions: Array<PermissionName> = [
    "KICK_MEMBERS",
    "BAN_MEMBERS",
    "ADMINISTRATOR",
    "MANAGE_CHANNELS",
    "MANAGE_GUILD",
    "MANAGE_MESSAGES",
    "MENTION_EVERYONE",
    "MUTE_MEMBERS",
    "DEAFEN_MEMBERS",
    "MOVE_MEMBERS",
    "MANAGE_NICKNAMES",
    "MANAGE_ROLES",
    "MANAGE_WEBHOOKS",
    "MANAGE_GUILD_EXPRESSIONS",
    "MANAGE_EVENTS",
    "MANAGE_THREADS",
    "MODERATE_MEMBERS",
];
export const AllPermissions = Object.keys(Permissions) as Array<PermissionName>;

export const LockPermissionsList = [
    Permissions.ADD_REACTIONS,
    Permissions.SEND_MESSAGES,
    Permissions.USE_APPLICATION_COMMANDS,
    Permissions.CREATE_PUBLIC_THREADS,
    Permissions.CREATE_PRIVATE_THREADS,
    Permissions.SEND_MESSAGES_IN_THREADS,
];
export const LockPermissions = LockPermissionsList.reduce((a, b) => a | b, 0n);

export const Leveling = {
    startRate: 100,
    flatRate: 2000,
    flatRateStart: 20,
};

export const Economy = {
    // per point of a vote's weight
    vote: 250,
    daily: 100,
    // per day of the streak, up to the max
    dailyStreak: 10,
    dailyStreakMax: 10,
    weekly: 750,
    chores: { min: 15, max: 40 },
    // xp gains are multiplied by this while a vote is active
    voterXP: 2,
    // permanent badges for this many votes
    milestones: [10, 50, 100],
};

export const Leaderboard = {
    perPage: 10,
    // seconds. building the global one takes 700ms with 100,000 keys, up to 2500ms with 400,000
    globalCacheTime: 90,
    // 80ms with 100,000 keys, up to 300ms with 400,000
    serverCacheTime: 30,
};

const presences: Array<[minuteParity: number, second: number, presence: UpdatePresenceOptions]> = [
    [0, 0, { activities: [{ type: ActivityTypes.GAME, name: t("common.presences.femboys") }], status: "online" }],
    [0, 20, { activities: [{ type: ActivityTypes.GAME, name: t("common.presences.you") }], status: "online" }],
    [0, 40, { activities: [{ type: ActivityTypes.CUSTOM, name: t("common.presences.tail"), state: t("common.presences.tail") }], status: "online" }],
    [1, 0, { activities: [{ type: ActivityTypes.CUSTOM, name: t("common.presences.blush"), state: t("common.presences.blush") }], status: "online" }],
    [1, 20, { activities: [{ type: ActivityTypes.GAME, name: t("common.presences.servicing") }], status: "online" }],
    [1, 40, { activities: [{ type: ActivityTypes.WATCHING, name: t("common.presences.watching") }], status: "online" }],
];

export function getPresence(time = new Date()): UpdatePresenceOptions | undefined {
    const slot = Math.floor(time.getSeconds() / 20) * 20;
    return presences.find(([parity, second]) => time.getMinutes() % 2 === parity && slot === second)?.[2];
}

export { emojis } from "./Emojis.ts";
