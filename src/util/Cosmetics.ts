import DB from "../db/DB.ts";
import { t } from "../i18n/index.ts";

import { emojis } from "./Constants.ts";
import { addCoins, ensureUser } from "./Economy.ts";
import { logItem } from "./Items.ts";

// colors are gradient stops, one color is a solid fill
export const Accents = {
    "accent-pink": { colors: ["#FF6FB5"], price: 1500, emoji: "AccentPink" },
    "accent-red": { colors: ["#ED4245"], price: 1500, emoji: "AccentRed" },
    "accent-orange": { colors: ["#F57C2B"], price: 1500, emoji: "AccentOrange" },
    "accent-gold": { colors: ["#F1C40F"], price: 1500, emoji: "AccentGold" },
    "accent-green": { colors: ["#3BA55C"], price: 1500, emoji: "AccentGreen" },
    "accent-teal": { colors: ["#1ABC9C"], price: 1500, emoji: "AccentTeal" },
    "accent-blue": { colors: ["#3B82F6"], price: 1500, emoji: "AccentBlue" },
    "accent-rainbow": { colors: ["#FF3B3B", "#FF9F1C", "#FFE14D", "#3DDC84", "#3B82F6", "#A855F7"], price: 10_000, emoji: "AccentRainbow" },
} satisfies Record<string, { colors: Array<string>; emoji: string; price: number }>;

export const Backgrounds = {
    "background-sunset": { colors: ["#FF7E5F", "#FEB47B"], price: 4000, emoji: "BackgroundSunset" },
    "background-ocean": { colors: ["#2193B0", "#6DD5ED"], price: 4000, emoji: "BackgroundOcean" },
    "background-forest": { colors: ["#134E5E", "#71B280"], price: 4000, emoji: "BackgroundForest" },
    "background-candy": { colors: ["#FF9A9E", "#FECFEF"], price: 4000, emoji: "BackgroundCandy" },
    "background-midnight": { colors: ["#0F2027", "#203A43", "#2C5364"], price: 4000, emoji: "BackgroundMidnight" },
    "background-maid": { colors: ["#1E1E24", "#5C2A4A", "#FF6FB5"], price: 6000, emoji: "BackgroundMaid" },
    "background-aurora": { colors: ["#00C9FF", "#92FE9D", "#A770EF"], price: 8000, emoji: "BackgroundAurora" },
} satisfies Record<string, { colors: Array<string>; emoji: string; price: number }>;

export type AccentID = keyof typeof Accents;
export type BackgroundID = keyof typeof Backgrounds;
export type CosmeticID = AccentID | BackgroundID;
export type CosmeticSlot = "accent" | "background";
export interface RankCardStyle { accent: AccentID | null; background: BackgroundID | null }

export const isAccent = (id: string): id is AccentID => id in Accents;
export const isBackground = (id: string): id is BackgroundID => id in Backgrounds;
export const isCosmetic = (id: string): id is CosmeticID => isAccent(id) || isBackground(id);
const info = (id: CosmeticID): { colors: Array<string>; emoji: string; price: number } => (isAccent(id) ? Accents[id] : Backgrounds[id]);

export const cosmeticPrice = (id: CosmeticID): number => info(id).price;
export const cosmeticColors = (id: CosmeticID): Array<string> => info(id).colors;
export const cosmeticSlot = (id: CosmeticID): CosmeticSlot => (isAccent(id) ? "accent" : "background");

export function cosmeticName(id: CosmeticID): string {
    const emoji = (emojis.cosmetics as Record<string, string>)[info(id).emoji] ?? "";
    return `${emoji} **${t(`cosmetics.${id}`)}**`.trim();
}

export async function getOwnedCosmetics(user: string): Promise<Array<CosmeticID>> {
    const rows = await DB<Array<{ item: string }>>`SELECT item FROM inventory WHERE user_id = ${user} AND (item LIKE 'accent-%' OR item LIKE 'background-%')`;
    return rows.map(({ item }) => item).filter(isCosmetic);
}

export async function getRankCardStyle(user: string): Promise<RankCardStyle> {
    const [row] = await DB<Array<{ rank_card: { accent?: string; background?: string } }>>`SELECT rank_card FROM users WHERE id = ${user}`;
    const accent = row?.rank_card.accent, background = row?.rank_card.background;
    // anything that's been removed since goes back to the default
    return { accent: accent !== undefined && isAccent(accent) ? accent : null, background: background !== undefined && isBackground(background) ? background : null };
}

/** Puts one on, or takes it off with null */
export async function setRankCardStyle(user: string, slot: CosmeticSlot, id: CosmeticID | null): Promise<void> {
    await DB`UPDATE users SET rank_card = ${id === null ? DB`rank_card - ${slot}::TEXT` : DB`rank_card || jsonb_build_object(${slot}::TEXT, ${id}::TEXT)`}, updated_at = CURRENT_TIMESTAMP(3) WHERE id = ${user}`;
}

export async function resetRankCardStyle(user: string): Promise<void> {
    await DB`UPDATE users SET rank_card = '{}', updated_at = CURRENT_TIMESTAMP(3) WHERE id = ${user}`;
}

/** Their balance after, "owned" if they already have it, or null if they can't afford it */
export async function buyCosmetic(user: string, id: CosmeticID): Promise<number | "owned" | null> {
    const poor = new Error("not enough coins");
    return DB.begin<number | "owned">(async () => {
        await ensureUser(user);
        // taken first, so buying it twice at once can't charge twice
        const [added] = await DB<Array<{ item: string }>>`INSERT INTO inventory ${DB({ user_id: user, item: id, amount: 1 })} ON CONFLICT DO NOTHING RETURNING item`;
        if (added === undefined) return "owned";
        await logItem(user, id, 1, 1, `shop:${id}`);
        const balance = await addCoins(user, -cosmeticPrice(id), `shop:${id}`);
        // undoes the insert
        if (balance === null) throw poor;
        return balance;
    }).catch((err: unknown) => {
        if (err === poor) return null;
        throw err;
    });
}
