import { type AnyTextableGuildChannel, type CreateMessageOptions, type GuildCommandInteraction, Message } from "oceanic.js";

import GuildConfig from "../db/Models/GuildConfig.ts";
import UserConfig from "../db/Models/UserConfig.ts";
import Vote from "../db/Models/Vote.ts";
import Redis, { scanKeys } from "../db/Redis.ts";
import { t } from "../i18n/index.ts";

import { checkAchievements, unlockedText } from "./Achievements.ts";
import { Economy, Leaderboard, Leveling as Rates } from "./Constants.ts";
import { getCurrency } from "./Economy.ts";
import { makeEmbed } from "./Embeds.ts";
import { isNSFW } from "./Images.ts";
import { debug } from "./Logger.ts";

export interface LevelInfo {
    leftover: number;
    level: number;
    needed: number;
    total: number;
}
export interface LeaderboardEntry { guild: string; user: string; xp: LevelInfo }

// leveling:<user>:<guild>, holding their xp
const XP_KEY = /^leveling:(\d{15,21}):(\d{15,21})$/;

export function calcExp(level: number): { level: number; total: number } {
    if (level > Rates.flatRateStart) {
        return { level: Rates.flatRate, total: calcExp(Rates.flatRateStart).total + (level - Rates.flatRateStart) * Rates.flatRate };
    }
    let total = 0;
    for (let i = 0; i <= level; i++) total += i < Rates.flatRateStart ? i * Rates.startRate : Rates.flatRate;
    return { level: level < Rates.flatRateStart ? level * Rates.startRate : Rates.flatRate, total };
}

export function calcLevel(xp: number): LevelInfo {
    const flatStart = calcExp(Rates.flatRateStart).total;
    let level = 0, leftover = xp;
    if (xp <= flatStart) {
        while (leftover >= calcExp(level + 1).level) {
            leftover -= calcExp(level + 1).level;
            level++;
        }
    } else {
        const over = xp - flatStart;
        level = Rates.flatRateStart + Math.floor(over / Rates.flatRate);
        leftover = over % Rates.flatRate;
    }
    return { level, total: xp, leftover, needed: calcExp(level + 1).level - leftover };
}

export async function getLeaderboard(guild: string | null, page = 1, user: string | null = null): Promise<{ total: number; values: Array<LeaderboardEntry> }> {
    const cacheKey = `leveling:leaderboard:${guild ?? "global"}`;
    if (page !== -1) {
        const [cached, cachedTotal] = await Promise.all([Redis.get(`${cacheKey}:${page}`), Redis.get(`${cacheKey}:total`)]);
        if (cached !== null && cachedTotal !== null) return { values: JSON.parse(cached) as Array<LeaderboardEntry>, total: Number(cachedTotal) };
    }
    const keys = (await scanKeys(`leveling:${user ?? "*"}:${guild ?? "*"}`, 100_000)).filter(key => XP_KEY.test(key));
    let values: Array<LeaderboardEntry> = [];
    // mget struggles with too many keys at once
    for (let i = 0; i < keys.length; i += 50_000) {
        const chunk = keys.slice(i, i + 50_000);
        const xp = await Redis.mget(...chunk);
        for (const [index, key] of chunk.entries()) {
            const total = Number(xp[index]);
            if (!total) continue;
            const [, keyUser, keyGuild] = XP_KEY.exec(key)!;
            values.push({ user: keyUser!, guild: keyGuild!, xp: calcLevel(total) });
        }
    }
    values.sort((a, b) => b.xp.total - a.xp.total);
    if (page !== -1) {
        values = values.slice((page - 1) * Leaderboard.perPage, page * Leaderboard.perPage);
        const ttl = guild ? Leaderboard.serverCacheTime : Leaderboard.globalCacheTime;
        await Promise.all([Redis.set(`${cacheKey}:${page}`, JSON.stringify(values), "EX", ttl), Redis.set(`${cacheKey}:total`, String(keys.length), "EX", ttl)]);
    }
    return { values, total: keys.length };
}

export async function getUserRank(user: string, guild: string | null): Promise<{ rank: number; total: number }> {
    const { values, total } = await getLeaderboard(guild, -1);
    const index = values.findIndex(entry => entry.user === user);
    return { rank: index === -1 ? -1 : index + 1, total };
}

export async function runLeveling(input: GuildCommandInteraction | Message<AnyTextableGuildChannel>): Promise<void> {
    const user = input instanceof Message ? input.author : input.user;
    if (user.bot) return;
    // set only if it isn't, so two at once can't both get through
    if (await Redis.set(`leveling:${user.id}:${input.guildID}:cooldown`, "", "EX", "60", "NX") === null) return;
    const oldLevel = calcLevel(await UserConfig.getXP(user.id, input.guildID)).level;
    const xp = await UserConfig.addXP(user.id, input.guildID, await Vote.isActive(user.id) ? Economy.voterXP : 1);
    const { level } = calcLevel(xp);
    if (level <= oldLevel) return;
    debug("leveling", `${user.tag} (${user.id}, ${input.guildID}) leveled up from ${oldLevel} to ${level}`);

    const gConfig = await GuildConfig.get(input.guildID);
    const roles = gConfig.levelingRoles.filter(([role, required]) => calcExp(required).total <= xp && !input.member.roles.includes(role)).map(([role]) => role);
    for (const role of roles) {
        debug("leveling:roles", `Adding the role ${role} to ${user.tag} (${user.id}, ${input.guildID}) for leveling up from ${oldLevel} to ${level}`);
        await input.member.addRole(role, `Leveling (${oldLevel} -> ${level})`).catch(() => {
            debug("leveling:roles", `Failed to add the role ${role} to ${user.tag} (${user.id}, ${input.guildID})`);
        });
    }
    // level ones are only said with the level up, otherwise they're just there in /achievements
    const unlocked = await checkAchievements(user.id).catch(() => []);
    if (!gConfig.settings.announceLevelUp) return;

    const achievements = unlockedText(unlocked, await getCurrency(input.guildID), isNSFW(input.channel));
    const extra = achievements === null ? "" : `\n\n${achievements}`;
    const gained = roles.length === 0 ? "" : t("commands.rank.rolesGained", roles.map(role => `- <@&${role}>`).join("\n"));
    const permissions = input.channel.permissionsOf(input.client.user.id);
    if (!permissions.has("SEND_MESSAGES")) {
        const names = roles.length === 0 ? "" : t("commands.rank.rolesGained", roles.map(role => `- ${input.channel.guild.roles.get(role)?.name ?? `<@&${role}>`}`).join("\n"));
        await user.createDM()
            .then(async dm => dm.createMessage({ content: `${t("commands.rank.levelUpDM", input.channel.guild.name, oldLevel, level, names)}${extra}` }))
            .catch(() => null);
        return;
    }
    const content: CreateMessageOptions = permissions.has("EMBED_LINKS")
        ? { embeds: makeEmbed(true, user).setTitle(t("commands.rank.levelUpTitle")).setDescription(`${t("commands.rank.levelUp", `<@${user.id}>`, oldLevel, level, gained)}${extra}`).toJSON(true) }
        : { content: `${t("commands.rank.levelUp", `<@${user.id}>`, oldLevel, level, gained)}${extra}`, allowedMentions: { users: false, roles: false } };
    // a normal message, since a followup could take the place of the command's own response
    const message = await input.channel.createMessage(content).catch(() => null);
    if (message) setTimeout(() => void message.delete().catch(() => null), 20_000);
}
