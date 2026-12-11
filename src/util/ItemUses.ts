import DB from "../db/DB.ts";

import { addItem, type ItemID, removeItem } from "./Items.ts";

// keep: it isn't used up, consume: it's gone after, give: the target gets it
export type UseEffect = "keep" | "consume" | "give";
export interface ItemUse { effect: UseEffect; target: boolean }

const self = (effect: UseEffect = "keep"): ItemUse => ({ effect, target: false });
const on = (effect: UseEffect = "keep"): ItemUse => ({ effect, target: true });

export const Uses: Record<ItemID, ItemUse> = {
    "cookie": on("consume"),
    "tea": on("consume"),
    "bone": on("give"),
    "cupcake": self("consume"),
    "candy": on("consume"),
    "spray-bottle": on(),
    "feather-duster": on(),
    "bell": self(),
    "ribbon": on("give"),
    "teddy-bear": on("give"),
    "tulip": on("give"),
    "lucky-apple": self(),
    "pumpkin": self("consume"),
    "mop-bucket": on(),
    "candle": self(),
    "diamond": on("give"),
    "big-heart": on("give"),
    "tiny-trophy": on("give"),
    "maid-plushie": self(),
    "crown": on("give"),
    "lube": on("consume"),
    "knot": on(),
    "lipstick": on(),
    "sex-dice": on(),
    "butt-plug": on("give"),
    "collar": on("give"),
    "leash": on(),
    "jockstrap": on("give"),
    "ball-gag": on(),
    "handcuffs": on(),
    "bedroom-key": on(),
    "harness": on("give"),
    "champagne": on("consume"),
    "silk-sheets": on(),
    "horse-toy": on(),
    "shy-maid-plushie": self(),
    "poster": self(),
};

/** Uses one of their items, false if they don't have it anymore */
export async function useItem(user: string, item: ItemID, target: string | null): Promise<boolean> {
    const { effect } = Uses[item];
    return DB.begin<boolean>(async () => {
        if (effect === "keep") {
            const [row] = await DB<Array<{ amount: number }>>`SELECT amount FROM inventory WHERE user_id = ${user} AND item = ${item}`;
            return row !== undefined;
        }
        const given = effect === "give" && target !== null;
        if (!await removeItem(user, item, 1, given ? `give:${target}` : (target === null ? "use" : `use:${target}`))) return false;
        if (given) await addItem(target, item, 1, `gift:${user}`);
        return true;
    });
}
