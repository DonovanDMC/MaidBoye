import DB from "../db/DB.ts";
import { DefaultPreferencesBits } from "../db/Models/UserConfig.ts";
import { t } from "../i18n/index.ts";

import { emojis } from "./Constants.ts";

export const Rarities = ["common", "uncommon", "rare", "epic", "legendary"] as const;
export type Rarity = typeof Rarities[number];

export const Items = {
    "cookie": { rarity: "common", emoji: "ItemCookie", price: 150 },
    "tea": { rarity: "common", emoji: "ItemTea", price: 150 },
    "bone": { rarity: "common", emoji: "ItemBone", price: 150 },
    "cupcake": { rarity: "common", emoji: "ItemCupcake", price: 150 },
    "candy": { rarity: "common", emoji: "ItemCandy", price: 150 },
    "spray-bottle": { rarity: "common", emoji: "ItemSprayBottle", price: 150 },
    "feather-duster": { rarity: "uncommon", emoji: "ItemFeatherDuster", price: 450 },
    "bell": { rarity: "uncommon", emoji: "ItemBell", price: 450 },
    "ribbon": { rarity: "uncommon", emoji: "ItemRibbon", price: 450 },
    "teddy-bear": { rarity: "uncommon", emoji: "ItemTeddyBear", price: 450 },
    "tulip": { rarity: "uncommon", emoji: "ItemTulip", price: 450 },
    "lucky-apple": { rarity: "rare", emoji: "ItemLuckyApple", price: 1500 },
    "pumpkin": { rarity: "rare", emoji: "ItemPumpkin", price: 1500 },
    "mop-bucket": { rarity: "rare", emoji: "ItemMopBucket", price: 1500 },
    "candle": { rarity: "rare", emoji: "ItemCandle", price: 1500 },
    "diamond": { rarity: "epic", emoji: "ItemDiamond", price: 5000 },
    "big-heart": { rarity: "epic", emoji: "ItemBigHeart", price: 5000 },
    "tiny-trophy": { rarity: "epic", emoji: "ItemTinyTrophy", price: 5000 },
    // legendaries only come from crates
    "maid-plushie": { rarity: "legendary", emoji: "ItemMaidPlushie", price: null },
    "crown": { rarity: "legendary", emoji: "ItemCrown", price: null },
    // only seen in nsfw channels and dms
    "lube": { rarity: "common", emoji: "ItemLube", price: 200, nsfw: true },
    "knot": { rarity: "common", emoji: "ItemKnot", price: 200, nsfw: true, art: "clyde_wolf" },
    "lipstick": { rarity: "common", emoji: "ItemLipstick", price: 200, nsfw: true },
    "sex-dice": { rarity: "common", emoji: "ItemSexDice", price: 200, nsfw: true, art: "purrr-evil" },
    "butt-plug": { rarity: "common", emoji: "ItemButtPlug", price: 200, nsfw: true, art: "purrr-evil" },
    "collar": { rarity: "uncommon", emoji: "ItemCollar", price: 600, nsfw: true, art: "kiwyne" },
    "leash": { rarity: "uncommon", emoji: "ItemLeash", price: 600, nsfw: true, art: "cybercorn_entropic" },
    "jockstrap": { rarity: "uncommon", emoji: "ItemJockstrap", price: 600, nsfw: true, art: "sigma_x" },
    "ball-gag": { rarity: "uncommon", emoji: "ItemBallGag", price: 600, nsfw: true, art: "purrr-evil" },
    "handcuffs": { rarity: "rare", emoji: "ItemHandcuffs", price: 2000, nsfw: true },
    "bedroom-key": { rarity: "rare", emoji: "ItemBedroomKey", price: 2000, nsfw: true, art: "ficficponyfic" },
    "harness": { rarity: "rare", emoji: "ItemHarness", price: 2000, nsfw: true, art: "purrr-evil" },
    "champagne": { rarity: "epic", emoji: "ItemChampagne", price: 6000, nsfw: true },
    "silk-sheets": { rarity: "epic", emoji: "ItemSilkSheets", price: 6000, nsfw: true },
    "horse-toy": { rarity: "legendary", emoji: "ItemHorseToy", price: null, nsfw: true, art: "clyde_wolf" },
    "shy-maid-plushie": { rarity: "legendary", emoji: "ItemShyMaidPlushie", price: null, nsfw: true },
    "poster": { rarity: "legendary", emoji: "ItemPoster", price: null, nsfw: true },
} satisfies Record<string, { art?: string; emoji: string; nsfw?: boolean; price: number | null; rarity: Rarity }>;
export type ItemID = keyof typeof Items;

// odds for each rarity, out of the total
const NORMAL: Record<Rarity, number> = { common: 55, uncommon: 27, rare: 12, epic: 5, legendary: 1 };
const BOOSTED: Record<Rarity, number> = { common: 40, uncommon: 32, rare: 18, epic: 8, legendary: 2 };

export const Crates = {
    "crate": { emoji: "ItemCrate", price: 500, rolls: 2, odds: NORMAL, nsfw: false },
    // from votes only
    "vote-crate": { emoji: "ItemVoteCrate", price: null, rolls: 3, odds: BOOSTED, nsfw: false },
    "lewd-crate": { emoji: "ItemLewdCrate", price: 750, rolls: 2, odds: NORMAL, nsfw: true },
} satisfies Record<string, { emoji: string; nsfw: boolean; odds: Record<Rarity, number>; price: number | null; rolls: number }>;
export type CrateID = keyof typeof Crates;

// bought from discord's store, see util/Premium.ts. they're never sold, found or rolled
export const Boosters = {
    "coin-booster": { emoji: "🪙", price: null, kind: "coins" },
    "xp-booster": { emoji: "✨", price: null, kind: "xp" },
} satisfies Record<string, { emoji: string; kind: "coins" | "xp"; price: null }>;
export type BoosterID = keyof typeof Boosters;
export type AnyItemID = ItemID | CrateID | BoosterID;

// chance of finding something when claiming, and of it being lewd when it's somewhere nsfw
export const FindChance = { daily: 0.1, chores: 0.05, nsfw: 0.5 };

export const isItem = (id: string): id is ItemID => id in Items;
export const isCrate = (id: string): id is CrateID => id in Crates;
export const isBooster = (id: string): id is BoosterID => id in Boosters;
export const isAnyItem = (id: string): id is AnyItemID => isItem(id) || isCrate(id) || isBooster(id);
const info = (id: AnyItemID): { emoji: string; price: number | null } => (isCrate(id) ? Crates[id] : (isBooster(id) ? Boosters[id] : Items[id]));

// the emoji names in the table are swapped for mentions at startup, so they're looked up when used. ones not there are used as they are
export function itemEmoji(id: AnyItemID): string {
    const name = info(id).emoji;
    return (emojis.items as Record<string, string>)[name] ?? name;
}

export function itemName(id: AnyItemID, amount = 1): string {
    return `${itemEmoji(id)} **${t(`items.${id}.name`)}**${amount === 1 ? "" : ` x${amount.toLocaleString()}`}`;
}

export function itemPrice(id: AnyItemID): number | null {
    return info(id).price;
}

/** Who drew it, for art that isn't ours (see src/assets/items/CREDITS.md) */
export function itemArtist(id: AnyItemID): string | null {
    return isItem(id) ? (Items[id] as { art?: string }).art ?? null : null;
}

export function isNSFWItem(id: AnyItemID): boolean {
    if (isBooster(id)) return false;
    return isCrate(id) ? Crates[id].nsfw : "nsfw" in Items[id];
}

/** Rolls from the lewd items when nsfw, otherwise the normal ones */
export function rollItem(odds: Record<Rarity, number> = NORMAL, random = Math.random, nsfw = false): ItemID {
    const total = Rarities.reduce((sum, rarity) => sum + odds[rarity], 0);
    let pick = random() * total, rarity: Rarity = "common";
    for (const r of Rarities) {
        if (pick < odds[r]) {
            rarity = r;
            break;
        }
        pick -= odds[r];
    }
    const choices = (Object.keys(Items) as Array<ItemID>).filter(id => Items[id].rarity === rarity && isNSFWItem(id) === nsfw);
    return choices[Math.floor(random() * choices.length)]!;
}

/** Saves a change to their inventory, for tracking down anything odd. The reason is like economy_log's */
export async function logItem(user: string, item: string, amount: number, total: number, reason: string): Promise<void> {
    await DB`INSERT INTO inventory_log ${DB({ user_id: user, item, amount, total, reason })}`;
}

export interface InventoryEntry { amount: number; createdAt: Date; item: string; reason: string; total: number }
export async function getInventoryLog(user: string, page: number, perPage: number): Promise<{ total: number; values: Array<InventoryEntry> }> {
    const [values, [{ total }]] = await Promise.all([
        DB<Array<InventoryEntry>>`SELECT item, amount, total, reason, created_at AS "createdAt" FROM inventory_log WHERE user_id = ${user} ORDER BY seq DESC LIMIT ${perPage} OFFSET ${(page - 1) * perPage}`,
        DB<[{ total: number }]>`SELECT COUNT(*)::INT AS total FROM inventory_log WHERE user_id = ${user}`,
    ]);
    return { values, total };
}

export async function addItem(user: string, item: AnyItemID, amount: number, reason: string): Promise<number> {
    return DB.begin<number>(async () => {
        await DB`INSERT INTO users ${DB({ id: user, preferences: String(DefaultPreferencesBits) })} ON CONFLICT DO NOTHING`;
        const [{ total }] = await DB<[{ total: number }]>`INSERT INTO inventory ${DB({ user_id: user, item, amount })}
            ON CONFLICT (user_id, item) DO UPDATE SET amount = inventory.amount + EXCLUDED.amount RETURNING amount AS total`;
        await logItem(user, item, amount, total, reason);
        return total;
    });
}

/** Take items away, false if they don't have that many */
export async function removeItem(user: string, item: AnyItemID, amount: number, reason: string): Promise<boolean> {
    return DB.begin<boolean>(async () => {
        // all of them deletes the row, amounts can't be zero
        const [taken] = await DB<Array<{ amount: number }>>`DELETE FROM inventory WHERE user_id = ${user} AND item = ${item} AND amount = ${amount} RETURNING amount`;
        const [left]: Array<{ amount: number } | undefined> = taken === undefined ? await DB<Array<{ amount: number }>>`UPDATE inventory SET amount = amount - ${amount} WHERE user_id = ${user} AND item = ${item} AND amount > ${amount} RETURNING amount` : [{ amount: 0 }];
        if (left === undefined) return false;
        await logItem(user, item, -amount, left.amount, reason);
        return true;
    });
}

/** What they have, rarest first, then crates and boosters. Items that no longer exist are left out */
export async function getInventory(user: string): Promise<Array<{ amount: number; item: AnyItemID }>> {
    const rows = await DB<Array<{ amount: number; item: string }>>`SELECT item, amount FROM inventory WHERE user_id = ${user}`;
    const order = (id: AnyItemID): number => (isBooster(id) ? -2 : (isCrate(id) ? -1 : Rarities.indexOf(Items[id].rarity)));
    return rows
        .filter((row): row is { amount: number; item: AnyItemID } => isAnyItem(row.item))
        .toSorted((a, b) => order(b.item) - order(a.item) || a.item.localeCompare(b.item));
}

/** Open crates, giving what came out of them */
export async function openCrate(user: string, crate: CrateID, amount = 1): Promise<Array<ItemID> | null> {
    return DB.begin<Array<ItemID> | null>(async () => {
        if (!await removeItem(user, crate, amount, "open")) return null;
        const found = Array.from({ length: Crates[crate].rolls * amount }, () => rollItem(Crates[crate].odds, Math.random, Crates[crate].nsfw));
        for (const item of found) await addItem(user, item, 1, `crate:${crate}`);
        return found;
    });
}
