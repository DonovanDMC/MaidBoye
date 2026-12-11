import { afterAll, describe, expect, mock, test } from "bun:test";
import { EntitlementTypes } from "oceanic.js";

import type MaidBoye from "../src/Client.ts";
import type { Entitlement } from "oceanic.js";

// only with the test database, see preload.ts
const enabled = process.env.MAIDBOYE_TEST_DATABASE_URL !== undefined;

const { default: DB } = await import("../src/db/DB.ts");
const { default: Config } = await import("../src/config/Config.ts");
const { addItem, getInventory } = await import("../src/util/Items.ts");
const { claim } = await import("../src/util/Economy.ts");
const { payOut } = await import("../src/util/Earning.ts");
const { deleteUserData } = await import("../src/util/DataDeletion.ts");
const premium = await import("../src/util/Premium.ts");

const USER = "210000000000000001", OTHER = "210000000000000002", GUILD = "110000000000000001";
const HOUR = 3_600_000;
const consumed: Array<string> = [];
const client = {
    application: { id: "100" },
    getUser: mock(async () => null),
    rest: { applications: { consumeEntitlement: mock(async (_app: string, id: string) => { consumed.push(id); }) } },
} as unknown as MaidBoye;

// plain objects with the fields that are read, since entitlements are classes
type Fake = Pick<Entitlement, "consumed" | "deleted" | "endsAt" | "guildID" | "id" | "skuID" | "startsAt" | "type" | "userID">;
let next = 1;
function entitlement(sku: string, owner: { guildID?: string; userID?: string }, extra: Partial<Fake> = {}): Fake {
    return {
        id: `500000000000000${String(next++).padStart(3, "0")}`, skuID: sku, userID: owner.userID ?? null, guildID: owner.guildID ?? null,
        type: EntitlementTypes.PURCHASE, consumed: false, deleted: false, startsAt: new Date(Date.now() - HOUR), endsAt: new Date(Date.now() + 30 * 24 * HOUR), ...extra,
    };
}
const handle = (e: Fake, deleted?: boolean): Promise<void> => premium.handleEntitlement(client, e as Entitlement, deleted);
const amount = async (user: string, item: string): Promise<number> => (await getInventory(user)).find(entry => entry.item === item)?.amount ?? 0;

describe.skipIf(!enabled)("premium", () => {
    afterAll(async () => {
        await DB`DELETE FROM entitlements WHERE user_id IN (${USER}, ${OTHER}) OR guild_id = ${GUILD}`;
        await DB`DELETE FROM boosts WHERE user_id IN (${USER}, ${OTHER})`;
        await DB`DELETE FROM premium_guilds WHERE user_id IN (${USER}, ${OTHER})`;
        await DB`DELETE FROM inventory WHERE user_id IN (${USER}, ${OTHER})`;
        await DB`DELETE FROM economy_log WHERE user_id IN (${USER}, ${OTHER})`;
        await DB`DELETE FROM users WHERE id IN (${USER}, ${OTHER})`;
    });

    test("subscriptions count while active, and stop when ended or deleted", async () => {
        const sub = entitlement(Config.premium.userSKU!, { userID: USER });
        await handle(sub);
        expect(premium.isPremiumUser(USER)).toBe(true);
        expect(premium.userPremium(USER)?.getTime()).toBe(sub.endsAt!.getTime());
        expect(premium.isPremiumUser(OTHER)).toBe(false);

        await handle({ ...sub, endsAt: new Date(Date.now() - 1000) });
        expect(premium.isPremiumUser(USER)).toBe(false);
        await handle(sub);
        await handle(sub, true);
        expect(premium.isPremiumUser(USER)).toBe(false);
    });

    test("a premium user's server has premium while they do", async () => {
        const OTHER_GUILD = "110000000000000002";
        expect(await premium.setPremiumGuild(USER, GUILD)).toBeNull();
        // not premium yet, so it doesn't count
        expect(await premium.isPremiumGuild(GUILD)).toBe(false);

        const sub = entitlement(Config.premium.userSKU!, { userID: USER });
        await handle(sub);
        expect(await premium.isPremiumGuild(GUILD)).toBe(true);
        expect(await premium.guildSupporters(GUILD)).toEqual([USER]);
        expect(await premium.isPremiumGuild(null)).toBe(false);

        // moving it takes it away from the old one
        expect(await premium.setPremiumGuild(USER, OTHER_GUILD)).toBe(GUILD);
        expect(await premium.premiumGuildOf(USER)).toBe(OTHER_GUILD);
        expect(await premium.isPremiumGuild(GUILD)).toBe(false);
        expect(await premium.isPremiumGuild(OTHER_GUILD)).toBe(true);

        await handle(sub, true);
        expect(await premium.isPremiumGuild(OTHER_GUILD)).toBe(false);
        expect(await premium.setPremiumGuild(USER, null)).toBe(OTHER_GUILD);
        expect(await premium.premiumGuildOf(USER)).toBeNull();
    });

    test("a booster is given once, consumed, and taken back if refunded", async () => {
        const booster = entitlement(Config.premium.coinBoosterSKU!, { userID: OTHER }, { endsAt: null, startsAt: null });
        await handle(booster);
        await handle(booster);
        expect(await amount(OTHER, "coin-booster")).toBe(1);
        expect(consumed).toContain(booster.id);
        // the update after it's consumed
        await handle({ ...booster, consumed: true });
        expect(await amount(OTHER, "coin-booster")).toBe(1);

        await handle({ ...booster, consumed: true }, true);
        expect(await amount(OTHER, "coin-booster")).toBe(0);
        // a second refund event doesn't take another
        await addItem(OTHER, "coin-booster", 1, "test");
        await handle({ ...booster, consumed: true }, true);
        expect(await amount(OTHER, "coin-booster")).toBe(1);
    });

    test("boosters last a day, and using another adds a day", async () => {
        expect(await premium.useBooster(USER, "xp-booster")).toBeNull();
        await addItem(USER, "xp-booster", 2, "test");
        const first = (await premium.useBooster(USER, "xp-booster"))!.getTime();
        expect(Math.abs(first - (Date.now() + 24 * HOUR))).toBeLessThan(5000);
        const second = (await premium.useBooster(USER, "xp-booster"))!.getTime();
        expect(Math.abs(second - (first + 24 * HOUR))).toBeLessThan(5000);
        expect(await amount(USER, "xp-booster")).toBe(0);
        expect((await premium.getBoosts(USER)).xp?.getTime()).toBe(second);
        expect((await premium.getBoosts(USER)).coins).toBeUndefined();
    });

    test("multipliers add together", async () => {
        await DB`DELETE FROM boosts WHERE user_id = ${OTHER}`;
        expect(await premium.coinMultiplier(OTHER)).toBe(1);
        expect(await premium.xpMultiplier(OTHER, GUILD)).toBe(1);
        await addItem(OTHER, "coin-booster", 1, "test");
        await premium.useBooster(OTHER, "coin-booster");
        expect(await premium.coinMultiplier(OTHER)).toBe(2);

        const sub = entitlement(Config.premium.userSKU!, { userID: OTHER });
        await handle(sub);
        await premium.setPremiumGuild(OTHER, GUILD);
        expect(await premium.coinMultiplier(OTHER)).toBe(2.5);
        expect(await premium.xpMultiplier(OTHER, GUILD)).toBe(2);
        expect(premium.cooldownFor(OTHER, 60_000)).toBe(45_000);
        expect(premium.cooldownFor(USER, 60_000)).toBe(60_000);

        // earnings and claims are boosted, the rolled amount is what's multiplied
        const paid = await payOut(OTHER, 100, null, "test");
        expect(paid).toMatchObject({ coins: 250, multiplier: 2.5 });
        const daily = await claim(OTHER, "daily");
        expect(daily.ok && daily.multiplier).toBe(2.5);

        await handle(sub, true);
    });

    test("deleting their data removes boosts, purchases and their server", async () => {
        await deleteUserData(OTHER);
        expect(await premium.getBoosts(OTHER)).toEqual({});
        expect(await premium.premiumGuildOf(OTHER)).toBeNull();
        const [{ count }] = await DB<[{ count: number }]>`SELECT count(*)::INT AS count FROM entitlements WHERE user_id = ${OTHER}`;
        expect(count).toBe(0);
    });
});

test("boosters map to their skus and back", () => {
    expect(premium.boosterForSKU(Config.premium.coinBoosterSKU!)).toBe("coin-booster");
    expect(premium.boosterForSKU(Config.premium.xpBoosterSKU!)).toBe("xp-booster");
    expect(premium.boosterForSKU(Config.premium.userSKU!)).toBeNull();
    expect(premium.skuForBooster("xp-booster")).toBe(Config.premium.xpBoosterSKU);
});
