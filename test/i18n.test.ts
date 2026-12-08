import { describe, expect, test } from "bun:test";

import en from "../src/i18n/en/index.ts";
import { t } from "../src/i18n/index.ts";
import { resolveEmojis, withMood } from "../src/util/Emojis.ts";

function names(value: object, prefix = ""): Array<string> {
    return Object.entries(value).flatMap(([key, child]) => [`${prefix}${key}`, ...(child !== null && typeof child === "object" && !Array.isArray(child) ? names(child as object, `${prefix}${key} > `) : [])]);
}

describe("i18n", () => {
    // keys are looked up by splitting on dots, so one with a dot in it can never be found
    test("no key has a dot in it", () => {
        expect(names(en).filter(name => name.split(" > ").at(-1)!.includes("."))).toEqual([]);
    });

    test("moods", () => {
        const maid = { happy: "<:MaidHappy:1>", shy: "<:MaidShy:2>", angry: "<:MaidAngry:3>", beta: "<:MaidBeta:4>" };
        expect(withMood("H-hey! That isn't a valid link..", maid)).toBe("H-hey! That isn't a valid link.. <:MaidAngry:3>");
        expect(withMood("Y-yay! It worked", maid)).toBe("Y-yay! It worked <:MaidHappy:1>");
        expect(withMood("U-um, you're missing some permissions..\n- Ban Members", maid)).toBe("U-um, you're missing some permissions.. <:MaidShy:2>\n- Ban Members");
        expect(withMood("Okay, I removed it.", maid)).toBe("Okay, I removed it.");
        // names haven't been swapped for mentions yet
        expect(withMood("H-hey!")).toBe("H-hey!");
    });

    test("emojis are resolved by name", () => {
        const tree = { a: "GreenTick", b: { c: "Missing", d: "✅" } };
        expect(resolveEmojis(new Map([["GreenTick", "<:GreenTick:1>"]]), tree)).toEqual(["Missing"]);
        expect(tree).toEqual({ a: "<:GreenTick:1>", b: { c: "Missing", d: "✅" } });
    });

    test("t", () => {
        expect(t("common.buttons.yes")).toBe("Yes");
        expect(t("logs.automod.enabled", true)).toBe("This rule was enabled.");
        expect(() => t("common.nope" as never)).toThrow("Missing text: common.nope");
    });
});
