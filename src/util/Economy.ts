import { randomUUID } from "node:crypto";

import DB from "../db/DB.ts";
import GuildConfig from "../db/Models/GuildConfig.ts";
import { DefaultPreferencesBits } from "../db/Models/UserConfig.ts";
import Vote from "../db/Models/Vote.ts";
import { t } from "../i18n/index.ts";

import { Economy as Rates, emojis } from "./Constants.ts";
import { addItem, FindChance, itemName, rollItem } from "./Items.ts";
import { discordTime } from "./Moderation.ts";
import { coinMultiplier, isPremiumUser, Perks } from "./Premium.ts";

export type Claim = "daily" | "weekly" | "chores";
const COOLDOWNS: Record<Claim, number> = { daily: 86_400_000, weekly: 604_800_000, chores: 3_600_000 };
// missing a day by this much still keeps the streak
const STREAK_GRACE = 86_400_000;

// voters and people who've never used a command don't have a row yet
export async function ensureUser(user: string): Promise<void> {
    await DB`INSERT INTO users ${DB({ id: user, preferences: String(DefaultPreferencesBits) })} ON CONFLICT DO NOTHING`;
}

export async function getBalance(user: string): Promise<number> {
    const [row] = await DB<Array<{ balance: number }>>`SELECT balance FROM users WHERE id = ${user}`;
    return row?.balance ?? 0;
}

/** Add (or with a negative amount, take) coins. Null if they don't have enough */
export async function addCoins(user: string, amount: number, reason: string): Promise<number | null> {
    return DB.begin<number | null>(async () => {
        await ensureUser(user);
        const [row] = await DB<Array<{ balance: number }>>`UPDATE users SET balance = balance + ${amount}, updated_at = CURRENT_TIMESTAMP(3)
            WHERE id = ${user} AND balance + ${amount} >= 0 RETURNING balance`;
        if (row === undefined) return null;
        await DB`INSERT INTO economy_log ${DB({ id: randomUUID(), user_id: user, amount, balance: row.balance, reason })}`;
        return row.balance;
    });
}

/** Move coins between people. Null if the sender doesn't have enough */
export async function transfer(from: string, to: string, amount: number): Promise<number | null> {
    return DB.begin<number | null>(async () => {
        const left = await addCoins(from, -amount, `give:${to}`);
        if (left === null) return null;
        await addCoins(to, amount, `gift:${from}`);
        return left;
    });
}

export type ClaimResult = { amount: number; balance: number; multiplier: number; ok: true; streak: number } | { next: Date; ok: false };

/** Daily, weekly or chores. The amount is worked out from the streak for daily */
export async function claim(user: string, type: Claim, chores = (): number => Rates.chores.min + Math.floor(Math.random() * (Rates.chores.max - Rates.chores.min + 1))): Promise<ClaimResult> {
    return DB.begin(async () => {
        await ensureUser(user);
        const [row] = await DB<Array<{ last: Date | null; streak: number }>>`SELECT ${DB(`${type}_at`)} AS last, daily_streak AS streak FROM users WHERE id = ${user} FOR UPDATE`;
        const now = Date.now(), last = row!.last?.getTime() ?? null;
        if (last !== null && now - last < COOLDOWNS[type]) return { ok: false, next: new Date(last + COOLDOWNS[type]) };
        let streak = 0, amount: number;
        if (type === "daily") {
            const grace = STREAK_GRACE * (isPremiumUser(user) ? Perks.userStreakGrace : 1);
            streak = last !== null && now - last < COOLDOWNS.daily + grace ? row!.streak + 1 : 1;
            amount = Rates.daily + Math.min(streak - 1, Rates.dailyStreakMax) * Rates.dailyStreak;
            await DB`UPDATE users SET daily_at = CURRENT_TIMESTAMP(3), daily_streak = ${streak} WHERE id = ${user}`;
        } else {
            amount = type === "weekly" ? Rates.weekly : chores();
            await DB`UPDATE users SET ${DB(`${type}_at`)} = CURRENT_TIMESTAMP(3) WHERE id = ${user}`;
        }
        const multiplier = await coinMultiplier(user);
        amount = Math.round(amount * multiplier);
        const balance = (await addCoins(user, amount, type))!;
        return { ok: true, amount, balance, multiplier, streak };
    });
}

/** Coins and vote crates for a vote, by its weight */
export async function rewardVote(vote: Vote): Promise<{ coins: number; crates: number }> {
    const coins = Rates.vote * vote.weight;
    // the weight is only kept when the list counted it extra
    await addCoins(vote.userID, coins, vote.weight === 1 ? `vote:${vote.list}` : `vote:${vote.list}:${vote.weight}`);
    await addItem(vote.userID, "vote-crate", vote.weight, vote.weight === 1 ? `vote:${vote.list}` : `vote:${vote.list}:${vote.weight}`);
    return { coins, crates: vote.weight };
}

/** With only, just the people it says yes to, like the members of a server */
export async function getCoinLeaderboard(page: number, perPage: number, only?: (user: string) => boolean): Promise<{ total: number; values: Array<{ balance: number; user: string }> }> {
    if (only !== undefined) {
        // coins aren't per server, so everyone with any is checked. far fewer people have coins than are in big servers
        const all = (await DB<Array<{ balance: number; user: string }>>`SELECT id AS user, balance FROM users WHERE balance > 0 ORDER BY balance DESC, id`).filter(row => only(row.user));
        return { values: all.slice((page - 1) * perPage, page * perPage), total: all.length };
    }
    const [values, [{ total }]] = await Promise.all([
        DB<Array<{ balance: number; user: string }>>`SELECT id AS user, balance FROM users WHERE balance > 0 ORDER BY balance DESC, id LIMIT ${perPage} OFFSET ${(page - 1) * perPage}`,
        DB<[{ total: number }]>`SELECT COUNT(*)::INT AS total FROM users WHERE balance > 0`,
    ]);
    return { values, total };
}

export interface EconomyEntry { amount: number; balance: number; createdAt: Date; reason: string }
export interface EconomySummary { chores: Date | null; daily: Date | null; earned: number; exists: boolean; peak: number; spent: number; streak: number; weekly: Date | null }

/** For staff looking someone up, their claims and totals */
export async function getEconomySummary(user: string): Promise<EconomySummary> {
    const [[row], [totals]] = await Promise.all([
        DB<Array<{ chores_at: Date | null; daily_at: Date | null; daily_streak: number; weekly_at: Date | null }>>`SELECT daily_at, daily_streak, weekly_at, chores_at FROM users WHERE id = ${user}`,
        DB<[{ earned: number; peak: number; spent: number }]>`SELECT COALESCE(SUM(amount) FILTER (WHERE amount > 0), 0)::INT AS earned,
            COALESCE(-SUM(amount) FILTER (WHERE amount < 0), 0)::INT AS spent, COALESCE(MAX(balance), 0)::INT AS peak FROM economy_log WHERE user_id = ${user}`,
    ]);
    // it's only reset when they next claim, so one that's run out is still stored
    const live = row?.daily_at != null && Date.now() - row.daily_at.getTime() < COOLDOWNS.daily + STREAK_GRACE;
    return { exists: row !== undefined, daily: row?.daily_at ?? null, streak: live ? row.daily_streak : 0, weekly: row?.weekly_at ?? null, chores: row?.chores_at ?? null, ...totals };
}

export async function getEconomyLog(user: string, page: number, perPage: number): Promise<{ total: number; values: Array<EconomyEntry> }> {
    const [values, [{ total }]] = await Promise.all([
        DB<Array<EconomyEntry>>`SELECT amount, balance, reason, created_at AS "createdAt" FROM economy_log WHERE user_id = ${user} ORDER BY seq DESC LIMIT ${perPage} OFFSET ${(page - 1) * perPage}`,
        DB<[{ total: number }]>`SELECT COUNT(*)::INT AS total FROM economy_log WHERE user_id = ${user}`,
    ]);
    return { values, total };
}

/** When they can claim it next, null if they can now */
export function nextClaim(type: Claim, last: Date | null): Date | null {
    const next = last === null ? null : last.getTime() + COOLDOWNS[type];
    return next === null || next <= Date.now() ? null : new Date(next);
}

// read when called, the names are only swapped for emojis at startup
const milestoneEmoji = (votes: number): string => emojis.economy[`voter${votes}` as keyof typeof emojis.economy];

export function milestoneBadge(votes: number): string {
    return `${milestoneEmoji(votes)} **${t("names.voterMilestone", votes)}**`;
}

/** Their vote badges, as [emoji, name]: active voter, and the highest milestone reached */
export async function voterBadges(user: string): Promise<Array<[emoji: string, name: string]>> {
    const [active, count] = await Promise.all([Vote.isActive(user), Vote.getCount(user)]);
    const milestone = Rates.milestones.filter(needed => count >= needed).at(-1);
    return [
        ...(active ? [[emojis.economy.voter, t("names.voter")] as [string, string]] : []),
        ...(milestone === undefined ? [] : [[milestoneEmoji(milestone), t("names.voterMilestone", milestone)] as [string, string]]),
    ];
}

export interface Currency { emoji: string; name: string }

/** A server's currency, or the defaults outside of one */
export async function getCurrency(guild?: string | null): Promise<Currency> {
    const set = guild ? (await GuildConfig.get(guild)).currency : null;
    return { emoji: set?.emoji ?? emojis.economy.coin, name: set?.name ?? t("commands.currency.defaultName") };
}

/** Just the emoji and amount, for lists where the name would repeat on every line */
export function formatPrice(amount: number, currency: Currency): string {
    return `${currency.emoji} **${amount.toLocaleString()}**`;
}

export function formatCoins(amount: number, currency: Currency): string {
    return `${currency.emoji} **${amount.toLocaleString()}** ${currency.name}`;
}

/** Under what was earned, when boosts changed it */
export const boostedNote = (multiplier: number): string => t("common.premium.boosted", Number(multiplier.toFixed(2)));

/** Claims for them, and gives back what to say. Somewhere nsfw, chores and finds can be lewd */
export async function runClaim(user: string, type: Claim, currency: Currency, nsfw = false): Promise<string> {
    if (type === "weekly" && !await Vote.isActive(user)) return t("commands.weekly.notVoter");
    const result = await claim(user, type);
    if (!result.ok) return t(`commands.${type}.wait`, discordTime(result.next, "R"));
    const coins = formatCoins(result.amount, currency), balance = formatCoins(result.balance, currency);
    let text: string;
    switch (type) {
        case "daily": text = t("commands.daily.done", coins, result.streak, balance); break;
        case "weekly": text = t("commands.weekly.done", coins, balance); break;
        case "chores": {
            const chores = t(nsfw && Math.random() < FindChance.nsfw ? "commands.chores.lewdList" : "commands.chores.list");
            text = t("commands.chores.done", chores[Math.floor(Math.random() * chores.length)]!, coins, balance);
            break;
        }
    }
    if (result.multiplier !== 1) text += `\n${boostedNote(result.multiplier)}`;
    if (type !== "weekly" && Math.random() < FindChance[type]) {
        const item = rollItem(undefined, Math.random, nsfw && Math.random() < FindChance.nsfw);
        await addItem(user, item, 1, type);
        text += `\n\n${t("commands.found", itemName(item))}`;
    }
    return text;
}
