import DB from "../db/DB.ts";

import { addCoins } from "./Economy.ts";

import type { ItemID } from "./Items.ts";

export const Bets = { min: 10, max: 10_000 };
export type Game = "coinflip" | "slots" | "russianroulette";
export type CoinSide = "heads" | "tails";

/** What they get back, counting their bet. 0 is a loss */
export interface Round<T> { payout: number; result: T }

// it lands on its side this often, and nobody wins
export const EDGE_CHANCE = 0.02;

export function coinflip(bet: number, side: CoinSide, random = Math.random): Round<CoinSide | "edge"> {
    const roll = random();
    if (roll < EDGE_CHANCE) return { payout: 0, result: "edge" };
    const result: CoinSide = roll < EDGE_CHANCE + (1 - EDGE_CHANCE) / 2 ? "heads" : "tails";
    return { payout: result === side ? bet * 2 : 0, result };
}

// weight is how often it comes up on each reel, three is what three of them pays. any two the same gives the bet back
export const SlotSymbols = [
    { item: "cookie", weight: 30, three: 4 },
    { item: "tea", weight: 25, three: 7 },
    { item: "bell", weight: 20, three: 11 },
    { item: "lucky-apple", weight: 13, three: 27 },
    { item: "diamond", weight: 8, three: 70 },
    { item: "crown", weight: 4, three: 300 },
] as const satisfies Array<{ item: ItemID; three: number; weight: number }>;
export type SlotSymbol = typeof SlotSymbols[number]["item"];

function spinReel(random: () => number): SlotSymbol {
    const total = SlotSymbols.reduce((sum, { weight }) => sum + weight, 0);
    let pick = random() * total;
    for (const { item, weight } of SlotSymbols) {
        if (pick < weight) return item;
        pick -= weight;
    }
    return SlotSymbols[0].item;
}

export function slotsPayout(reels: Array<SlotSymbol>, bet: number): number {
    const [a, b, c] = reels;
    if (a === b && b === c) return bet * SlotSymbols.find(({ item }) => item === a)!.three;
    if (a === b || b === c || a === c) return bet;
    return 0;
}

export function slots(bet: number, random = Math.random): Round<Array<SlotSymbol>> {
    const reels = [spinReel(random), spinReel(random), spinReel(random)];
    return { payout: slotsPayout(reels, bet), result: reels };
}

// surviving pays a bit under what the odds are worth
const ROULETTE_RETURN = 0.95;

export function rouletteMultiplier(bullets: number): number {
    return 6 / (6 - bullets) * ROULETTE_RETURN;
}

export function russianroulette(bet: number, bullets: number, random = Math.random): Round<"lived" | "died"> {
    const died = Math.floor(random() * 6) < bullets;
    return died ? { payout: 0, result: "died" } : { payout: Math.floor(bet * rouletteMultiplier(bullets)), result: "lived" };
}

/** Takes the bet and pays out together. Their balance after, or null if they can't cover the bet */
export async function settle(user: string, game: Game, bet: number, payout: number): Promise<number | null> {
    return DB.begin<number | null>(async () => {
        const balance = await addCoins(user, -bet, `game:${game}`);
        if (balance === null || payout === 0) return balance;
        return addCoins(user, payout, `game:${game}:win`);
    });
}
