import { describe, expect, test } from "bun:test";

import en from "../src/i18n/en/index.ts";
import { t } from "../src/i18n/index.ts";

function names(value: object, prefix = ""): Array<string> {
    return Object.entries(value).flatMap(([key, child]) => [`${prefix}${key}`, ...(child !== null && typeof child === "object" && !Array.isArray(child) ? names(child as object, `${prefix}${key} > `) : [])]);
}

describe("i18n", () => {
    // keys are looked up by splitting on dots, so one with a dot in it can never be found
    test("no key has a dot in it", () => {
        expect(names(en).filter(name => name.split(" > ").at(-1)!.includes("."))).toEqual([]);
    });

    test("t", () => {
        expect(t("common.buttons.yes")).toBe("Yes");
        expect(t("logs.automod.enabled", true)).toBe("This rule was enabled.");
        expect(() => t("common.nope" as never)).toThrow("Missing text: common.nope");
    });
});
