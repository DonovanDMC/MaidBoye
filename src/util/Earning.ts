import { addCoins, getBalance } from "./Economy.ts";
import { addItem, type ItemID, rollItem } from "./Items.ts";
import { coinMultiplier } from "./Premium.ts";

// coins are the range found there
export const Places = {
    "couch": { coins: [10, 40], nsfw: false },
    "laundry": { coins: [15, 50], nsfw: false },
    "under-the-bed": { coins: [10, 60], nsfw: false },
    "garden": { coins: [5, 35], nsfw: false },
    "attic": { coins: [20, 80], nsfw: false },
    "kitchen-drawer": { coins: [10, 45], nsfw: false },
    "coat-closet": { coins: [15, 55], nsfw: false },
    "apron": { coins: [20, 60], nsfw: false },
    "fountain": { coins: [25, 90], nsfw: false },
    "behind-the-fridge": { coins: [10, 50], nsfw: false },
    "mailbox": { coins: [15, 45], nsfw: false },
    "toy-drawer": { coins: [30, 120], nsfw: true },
    "strangers-bedroom": { coins: [40, 150], nsfw: true },
    "dungeon": { coins: [50, 180], nsfw: true },
    "locker-room": { coins: [30, 120], nsfw: true },
    "hot-tub": { coins: [30, 110], nsfw: true },
    "motel": { coins: [40, 140], nsfw: true },
    "backseat": { coins: [25, 100], nsfw: true },
} satisfies Record<string, { coins: [number, number]; nsfw: boolean }>;
export type PlaceID = keyof typeof Places;

export const Earnings = {
    // out of 1, what's left over finds nothing
    search: { item: 0.1, coins: 0.75 },
    beg: { coins: [5, 50], nsfwCoins: [15, 90], chance: 0.7 },
    perform: { coins: [80, 300], item: 0.15 },
} as const;

const between = ([min, max]: readonly [number, number], random: () => number): number => min + Math.floor(random() * (max - min + 1));

function shuffle<T>(list: Array<T>, random: () => number): Array<T> {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [copy[i], copy[j]] = [copy[j]!, copy[i]!];
    }
    return copy;
}

/** Three places to pick from. Somewhere nsfw, at least one of them is lewd */
export function pickPlaces(nsfw: boolean, random = Math.random): Array<PlaceID> {
    const all = Object.keys(Places) as Array<PlaceID>;
    const sfw = all.filter(id => !Places[id].nsfw), lewd = all.filter(id => Places[id].nsfw);
    if (!nsfw) return shuffle(sfw, random).slice(0, 3);
    const [first] = shuffle(lewd, random);
    return shuffle([first!, ...shuffle(all.filter(id => id !== first), random).slice(0, 2)], random);
}

export type SearchResult = { coins: number; type: "coins" } | { item: ItemID; type: "item" } | { type: "nothing" };

export function rollSearch(place: PlaceID, random = Math.random): SearchResult {
    const roll = random();
    if (roll < Earnings.search.item) return { item: rollItem(undefined, random, Places[place].nsfw), type: "item" };
    if (roll < Earnings.search.item + Earnings.search.coins) return { coins: between(Places[place].coins, random), type: "coins" };
    return { type: "nothing" };
}

/** Coins from begging, 0 if they were turned down */
export function rollBeg(lewd: boolean, random = Math.random): number {
    if (random() >= Earnings.beg.chance) return 0;
    return between(lewd ? Earnings.beg.nsfwCoins : Earnings.beg.coins, random);
}

export function rollPerform(random = Math.random): { coins: number; item: ItemID | null } {
    return { coins: between(Earnings.perform.coins, random), item: random() < Earnings.perform.item ? rollItem(undefined, random, true) : null };
}

/** Gives them what they earned with their boosts, the coins after boosting, and their balance after */
export async function payOut(user: string, rolled: number, item: ItemID | null, reason: string): Promise<{ balance: number; coins: number; multiplier: number }> {
    if (item !== null) await addItem(user, item, 1, reason);
    const multiplier = rolled === 0 ? 1 : await coinMultiplier(user), coins = Math.round(rolled * multiplier);
    return { coins, multiplier, balance: coins === 0 ? await getBalance(user) : (await addCoins(user, coins, reason))! };
}
