import DB from "../db/DB.ts";
import Vote from "../db/Models/Vote.ts";
import { t } from "../i18n/index.ts";

import { getOwnedCosmetics } from "./Cosmetics.ts";
import { addCoins, type Currency, ensureUser, formatCoins, getCurrency } from "./Economy.ts";
import { isNSFW } from "./Images.ts";
import { getInventory, isCrate, isNSFWItem, Items } from "./Items.ts";
import { calcLevel } from "./Leveling.ts";

import type { CommandInteraction, ComponentInteraction } from "./cmd/Command.ts";

// things that aren't recorded anywhere else, counted as they happen
export type Stat = "search" | "beg" | "perform" | "crates" | "used-on" | "wins" | "edge" | "jackpot" | "nine-lives";

interface Progress {
    chores: number;
    cosmetics: number;
    distinct: number;
    gifts: number;
    legendaries: number;
    level: number;
    lewdDistinct: number;
    peak: number;
    servers: number;
    stats: Partial<Record<Stat, number>>;
    streak: number;
    votes: number;
}

export const AchievementCategories = ["leveling", "coins", "earning", "items", "games", "lewd"] as const;
export type AchievementCategory = typeof AchievementCategories[number];

interface Achievement { category: AchievementCategory; goal: number; reward: number; progress(p: Progress): number }

const field = (name: Exclude<keyof Progress, "stats">) => (p: Progress): number => p[name];
const stat = (name: Stat) => (p: Progress): number => p.stats[name] ?? 0;

export const Achievements = {
    "level-5": { category: "leveling", goal: 5, reward: 250, progress: field("level") },
    "level-10": { category: "leveling", goal: 10, reward: 500, progress: field("level") },
    "level-25": { category: "leveling", goal: 25, reward: 1500, progress: field("level") },
    "level-50": { category: "leveling", goal: 50, reward: 5000, progress: field("level") },
    "servers-5": { category: "leveling", goal: 5, reward: 500, progress: field("servers") },
    "balance-1k": { category: "coins", goal: 1000, reward: 100, progress: field("peak") },
    "balance-10k": { category: "coins", goal: 10_000, reward: 1000, progress: field("peak") },
    "balance-100k": { category: "coins", goal: 100_000, reward: 5000, progress: field("peak") },
    "generous": { category: "coins", goal: 5, reward: 500, progress: field("gifts") },
    "voter": { category: "coins", goal: 1, reward: 250, progress: field("votes") },
    "streak-7": { category: "earning", goal: 7, reward: 300, progress: field("streak") },
    "streak-30": { category: "earning", goal: 30, reward: 2000, progress: field("streak") },
    "chores-50": { category: "earning", goal: 50, reward: 500, progress: field("chores") },
    "search-50": { category: "earning", goal: 50, reward: 500, progress: stat("search") },
    "beg-25": { category: "earning", goal: 25, reward: 250, progress: stat("beg") },
    "collector": { category: "items", goal: 10, reward: 750, progress: field("distinct") },
    "legendary": { category: "items", goal: 1, reward: 1000, progress: field("legendaries") },
    "crates-25": { category: "items", goal: 25, reward: 750, progress: stat("crates") },
    "used-on-10": { category: "items", goal: 10, reward: 300, progress: stat("used-on") },
    "dressed-up": { category: "items", goal: 1, reward: 250, progress: field("cosmetics") },
    "wins-10": { category: "games", goal: 10, reward: 250, progress: stat("wins") },
    "wins-100": { category: "games", goal: 100, reward: 2500, progress: stat("wins") },
    "edge": { category: "games", goal: 1, reward: 500, progress: stat("edge") },
    "jackpot": { category: "games", goal: 1, reward: 2000, progress: stat("jackpot") },
    "nine-lives": { category: "games", goal: 1, reward: 1500, progress: stat("nine-lives") },
    "perform-10": { category: "lewd", goal: 10, reward: 500, progress: stat("perform") },
    "lewd-collector": { category: "lewd", goal: 5, reward: 750, progress: field("lewdDistinct") },
} satisfies Record<string, Achievement>;
export type AchievementID = keyof typeof Achievements;
export const AchievementIDs = Object.keys(Achievements) as Array<AchievementID>;

export function isNSFWAchievement(id: AchievementID): boolean {
    return Achievements[id].category === "lewd";
}

export async function bumpStat(user: string, name: Stat, amount = 1): Promise<void> {
    await ensureUser(user);
    await DB`INSERT INTO user_stats ${DB({ user_id: user, stat: name, value: amount })} ON CONFLICT (user_id, stat) DO UPDATE SET value = user_stats.value + EXCLUDED.value`;
}

/** How far along they are on each achievement */
export async function getProgress(user: string): Promise<Record<AchievementID, number>> {
    const [[row], stats, inventory, cosmetics, votes] = await Promise.all([
        DB<Array<{ chores: number; gifts: number; peak: number; servers: number; streak: number; xp: number }>>`SELECT
            COALESCE((SELECT MAX(value::INT) FROM jsonb_each_text(u.levels)), 0) AS xp,
            (SELECT COUNT(*) FROM jsonb_object_keys(u.levels))::INT AS servers,
            u.daily_streak AS streak,
            COALESCE((SELECT MAX(balance) FROM economy_log WHERE user_id = u.id), 0) AS peak,
            (SELECT COUNT(*) FROM economy_log WHERE user_id = u.id AND reason = 'chores')::INT AS chores,
            (SELECT COUNT(*) FROM economy_log WHERE user_id = u.id AND reason LIKE 'give:%')::INT AS gifts
            FROM users u WHERE u.id = ${user}`,
        DB<Array<{ stat: Stat; value: number }>>`SELECT stat, value FROM user_stats WHERE user_id = ${user}`,
        getInventory(user),
        getOwnedCosmetics(user),
        Vote.getCount(user),
    ]);
    const items = inventory.map(({ item }) => item).filter((item): item is keyof typeof Items => !isCrate(item));
    const progress: Progress = {
        level: calcLevel(row?.xp ?? 0).level,
        servers: row?.servers ?? 0,
        streak: row?.streak ?? 0,
        peak: row?.peak ?? 0,
        chores: row?.chores ?? 0,
        gifts: row?.gifts ?? 0,
        stats: Object.fromEntries(stats.map(({ stat: name, value }) => [name, value])),
        distinct: items.filter(item => !isNSFWItem(item)).length,
        lewdDistinct: items.filter(isNSFWItem).length,
        legendaries: items.filter(item => Items[item].rarity === "legendary").length,
        cosmetics: cosmetics.length,
        votes,
    };
    return Object.fromEntries(AchievementIDs.map(id => [id, Achievements[id].progress(progress)])) as Record<AchievementID, number>;
}

export async function getUnlocked(user: string): Promise<Map<AchievementID, Date>> {
    const rows = await DB<Array<{ achievement: string; unlocked_at: Date }>>`SELECT achievement, unlocked_at FROM achievements WHERE user_id = ${user}`;
    return new Map(rows.filter(row => row.achievement in Achievements).map(row => [row.achievement as AchievementID, row.unlocked_at]));
}

/** Unlocks anything they've reached and pays for it, giving back what's new */
export async function checkAchievements(user: string): Promise<Array<AchievementID>> {
    const [progress, unlocked] = await Promise.all([getProgress(user), getUnlocked(user)]);
    const reached = AchievementIDs.filter(id => !unlocked.has(id) && progress[id] >= Achievements[id].goal);
    if (reached.length === 0) return [];
    const added = await DB.begin(async () => {
        await ensureUser(user);
        // two checks at once only pay out for the rows they actually added
        const rows = await DB<Array<{ achievement: AchievementID }>>`INSERT INTO achievements ${DB(reached.map(id => ({ user_id: user, achievement: id })))} ON CONFLICT DO NOTHING RETURNING achievement`;
        for (const { achievement } of rows) await addCoins(user, Achievements[achievement].reward, `achievement:${achievement}`);
        return rows.map(({ achievement }) => achievement);
    });
    // the rewards can be enough for the coin ones
    return added.length === 0 ? [] : [...added, ...await checkAchievements(user)];
}

export function achievementName(id: AchievementID): string {
    return t(`achievements.list.${id}.name`);
}

/** What to say about what they just unlocked, lewd ones left out outside of nsfw channels */
export function unlockedText(ids: Array<AchievementID>, currency: Currency, nsfw: boolean): string | null {
    const shown = ids.filter(id => nsfw || !isNSFWAchievement(id));
    if (shown.length === 0) return null;
    return shown.map(id => t("achievements.unlocked", achievementName(id), t(`achievements.list.${id}.description`), formatCoins(Achievements[id].reward, currency))).join("\n");
}

/** Checks after an economy command or button, and says what they unlocked in a followup */
export async function announceAchievements(interaction: CommandInteraction | ComponentInteraction): Promise<void> {
    const unlocked = await checkAchievements(interaction.user.id);
    if (unlocked.length === 0) return;
    const text = unlockedText(unlocked, await getCurrency(interaction.guildID), isNSFW(interaction.channel));
    if (text !== null) await interaction.createFollowup({ content: text });
}
