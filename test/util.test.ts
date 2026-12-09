import { describe, expect, test } from "bun:test";
import { ApplicationCommandOptionTypes } from "oceanic.js";

import { calcExp, calcLevel } from "../src/util/Leveling.ts";
import State from "../src/util/State.ts";
import { formatBytes, plural, truncate, truncateWords, ucwords } from "../src/util/Strings.ts";
import { dateToReadable, elapsed, ms, secondsToHMS } from "../src/util/Time.ts";

// the expected values are what @uwu-codes/utils gave, which these replaced
describe("Time", () => {
    test("ms", () => {
        expect(ms(0)).toBe("0s");
        expect(ms(0, { words: true })).toBe("0 seconds");
        expect(ms(500)).toBe("none");
        expect(ms(500, { words: true })).toBe("less than one second");
        expect(ms(3_661_001)).toBe("1h 1m 1s");
        expect(ms(3_661_001, { words: true })).toBe("1 hour 1 minute and 1 second");
        expect(ms(90_061_500, { words: true, ms: true, shortMS: true })).toBe("1 day 1 hour 1 minute 1 second and 500ms");
        expect(ms(2_628_000_000)).toBe("1mn");
        expect(ms(61_000n, { words: true })).toBe("1 minute and 1 second");
        expect(() => ms(-1)).toThrow(TypeError);
    });

    test("secondsToHMS", () => {
        expect(secondsToHMS(0)).toBe("00:00:00");
        expect(secondsToHMS(3661)).toBe("01:01:01");
        expect(secondsToHMS(86_399)).toBe("23:59:59");
    });

    test("dateToReadable", () => {
        expect(dateToReadable(new Date(2026, 11, 31, 23, 59, 58))).toBe("12/31/2026 23:59:58");
    });

    test("elapsed", () => {
        expect(elapsed(0n, 999n)).toBe("999ns");
        expect(elapsed(0n, 1_500n)).toBe("1.5µs");
        expect(elapsed(0n, 2_345_678n)).toBe("2.346ms");
        expect(elapsed(0n, 61_000_000_000n)).toBe("1 minute and 1 second");
    });
});

describe("Strings", () => {
    test("truncateWords", () => {
        expect(truncateWords("short", 10)).toBe("short");
        expect(truncateWords("hello world this is a test", 20)).toBe("hello world  (...)");
        expect(truncateWords("hello world this is a test", 20, false)).toBe("hello world this is ");
    });

    test("truncate", () => {
        expect(truncate("short", 10)).toBe("short");
        expect(truncate("x".repeat(20), 10)).toBe("xxxx (...)");
        expect(truncate("x".repeat(20), 10, false)).toBe("x".repeat(10));
    });

    test("ucwords", () => {
        expect(ucwords("the QUICK brown fox")).toBe("The Quick Brown Fox");
    });

    test("formatBytes", () => {
        expect(formatBytes(999)).toBe("999 B");
        expect(formatBytes(1500)).toBe("1.50 KB");
        expect(formatBytes("2500000000")).toBe("2.50 GB");
    });

    test("plural", () => {
        expect(plural("event", 1)).toBe("event");
        expect(plural("event", 2)).toBe("events");
        expect(plural("event", [])).toBe("events");
        expect(plural("box", 2, "es")).toBe("boxes");
    });
});

describe("State", () => {
    // the expected id is what the old bot made, so buttons on messages already sent keep working
    test("custom ids match the old bot", () => {
        const id = State.new("242843345402069002", "marry", "accept", 2).with("partner", "1").with("count", 3).with("yes", true);
        const encoded = State.encode([id.user, id.command, id.action, ...id.extraValues]);
        expect(encoded).toBe("1-:4lE&kASR2n/4Y{Q_+VEbjK:LR|+fyPiwJ^I[[4)6I~,{uWogPD");
        expect(State.decode(encoded, ["partner", "count", "yes"], ["string", "number", "boolean"])).toEqual({
            user: "242843345402069002", command: "marry", action: "accept", id: 2, partner: "1", count: 3, yes: true,
        });
        expect(State.decode(Buffer.from("1,NULL,exit0").toString("base64url"))).toEqual({ user: "1", command: null, action: "exit", id: 0 });
    });

    test("values with the separator are refused", () => {
        expect(() => State.new("1", "test", "thing").with("name", "a,b").encode()).toThrow("has the separator");
    });

    test("long states are refused", () => {
        expect(() => State.encode(["x".repeat(100)])).toThrow("encoded state is longer than 100");
    });
});

describe("Leveling", () => {
    test("calcExp", () => {
        expect(calcExp(1)).toEqual({ level: 100, total: 100 });
        expect(calcExp(5)).toEqual({ level: 500, total: 1500 });
        expect(calcExp(20)).toEqual({ level: 2000, total: 21_000 });
        expect(calcExp(23)).toEqual({ level: 2000, total: 27_000 });
    });

    test("calcLevel", () => {
        expect(calcLevel(0)).toEqual({ level: 0, total: 0, leftover: 0, needed: 100 });
        expect(calcLevel(150)).toEqual({ level: 1, total: 150, leftover: 50, needed: 150 });
        expect(calcLevel(1500)).toEqual({ level: 5, total: 1500, leftover: 0, needed: 600 });
        expect(calcLevel(27_005)).toEqual({ level: 23, total: 27_005, leftover: 5, needed: 1995 });
    });
});

describe("Items", () => {
    test("rolls follow the odds", async () => {
        const { Items, rollItem } = await import("../src/util/Items.ts");
        // the first number picks the rarity, the second the item in it
        const roll = (rarity: number, item = 0): string => {
            const values = [rarity, item];
            return rollItem(undefined, () => values.shift()!);
        };
        expect(Items[roll(0) as keyof typeof Items].rarity).toBe("common");
        expect(Items[roll(0.6) as keyof typeof Items].rarity).toBe("uncommon");
        expect(Items[roll(0.9) as keyof typeof Items].rarity).toBe("rare");
        expect(Items[roll(0.97) as keyof typeof Items].rarity).toBe("epic");
        expect(Items[roll(0.999) as keyof typeof Items].rarity).toBe("legendary");
    });

    test("lewd items only come from the lewd pool, and every rarity has some", async () => {
        const { isNSFWItem, Rarities, rollItem } = await import("../src/util/Items.ts");
        const starts = [0, 0.6, 0.9, 0.97, 0.999];
        for (const [i, start] of starts.entries()) {
            for (const nsfw of [false, true]) {
                for (const pick of [0, 0.5, 0.99]) {
                    const values = [start, pick];
                    const item = rollItem(undefined, () => values.shift()!, nsfw);
                    expect(isNSFWItem(item), `${Rarities[i]} ${nsfw}`).toBe(nsfw);
                }
            }
        }
    });

    test("every item has text and an emoji", async () => {
        const { Crates, Items } = await import("../src/util/Items.ts");
        const { default: en } = await import("../src/i18n/en/index.ts");
        const { emojis } = await import("../src/util/Emojis.ts");
        for (const [id, item] of Object.entries({ ...Items, ...Crates })) {
            expect(en.items[id as keyof typeof en.items], id).toBeDefined();
            expect(emojis.items[item.emoji as keyof typeof emojis.items], id).toBe(item.emoji);
            expect(await Bun.file(new URL(`../src/assets/emojis/${item.emoji}.png`, import.meta.url)).exists(), id).toBe(true);
        }
    });
});

test("every cosmetic has a name and an emoji", async () => {
    const { Accents, Backgrounds } = await import("../src/util/Cosmetics.ts");
    const { default: en } = await import("../src/i18n/en/index.ts");
    for (const [id, cosmetic] of Object.entries({ ...Accents, ...Backgrounds })) {
        expect(en.cosmetics[id as keyof typeof en.cosmetics], id).toBeDefined();
        expect(await Bun.file(new URL(`../src/assets/emojis/${cosmetic.emoji}.png`, import.meta.url)).exists(), id).toBe(true);
    }
});

test("every item has a use and something to say", async () => {
    const { Items } = await import("../src/util/Items.ts");
    const { Uses } = await import("../src/util/ItemUses.ts");
    const { default: en } = await import("../src/i18n/en/index.ts");
    for (const id of Object.keys(Items)) {
        expect(Uses[id as keyof typeof Uses], id).toBeDefined();
        const text = en.uses[id as keyof typeof en.uses];
        expect(text("<@1>", "<@2>"), id).toContain("<@1>");
        if (Uses[id as keyof typeof Uses].target) expect(text("<@1>", "<@2>"), id).toContain("<@2>");
    }
});

test("every shop section fits in one embed", async () => {
    const { shopPage } = await import("../src/interactions/applicationCommands/economy/shop.ts");
    const { Accents, Backgrounds } = await import("../src/util/Cosmetics.ts");
    // the longest a server's currency can make it
    const currency = { emoji: `<a:${"x".repeat(32)}:${"1".repeat(20)}>`, name: "x".repeat(32) };
    for (const section of ["items", "lewd", "cosmetics"] as const) {
        const { title, description } = shopPage(section, currency, 1_000_000_000, new Set(Object.keys({ ...Accents, ...Backgrounds }) as never));
        // emojis are still names here, once uploaded they're mentions about 40 characters long
        const worst = description.length + description.split("\n").length * 40;
        expect(worst, section).toBeLessThan(4096);
        expect(title.length + worst, section).toBeLessThan(6000);
    }
});

test("every achievement has text, and the list fits in one embed", async () => {
    const { AchievementIDs, Achievements } = await import("../src/util/Achievements.ts");
    const { achievementsPage } = await import("../src/interactions/applicationCommands/economy/achievements.ts");
    const { default: en } = await import("../src/i18n/en/index.ts");
    for (const id of AchievementIDs) {
        expect(en.achievements.list[id], id).toBeDefined();
        expect(Achievements[id].goal, id).toBeGreaterThan(0);
    }
    const currency = { emoji: `<a:${"x".repeat(32)}:${"1".repeat(20)}>`, name: "x".repeat(32) };
    const progress = Object.fromEntries(AchievementIDs.map(id => [id, 99_999])) as never;
    for (const nsfw of [false, true]) {
        const { description } = achievementsPage(progress, new Map(), currency, nsfw);
        // the only custom emoji is the currency's, which is already full length here
        expect(description.length, String(nsfw)).toBeLessThan(4096);
    }
});

describe("staff audit", () => {
    const command = (name: string, sub: string | null, options: Array<{ name: string; type: number; value: unknown }> = []): never => ({
        data: { type: 1, name, options: { raw: sub === null ? options : [{ type: 1, name: sub, options }], getOptions: () => options } },
    }) as never;

    test("webhook tokens are left out", async () => {
        const { redact } = await import("../src/util/StaffAudit.ts");
        expect(redact("set https://discord.com/api/webhooks/123/abc-DEF_ghi up")).toBe("set webhook 123 up");
        expect(redact("https://canary.discordapp.com/api/v10/webhooks/456/tok")).toBe("webhook 456");
        expect(redact("x".repeat(2000)).length).toBeLessThanOrEqual(1000);
    });

    test("which commands are recorded", async () => {
        const { isAudited } = await import("../src/util/StaffAudit.ts");
        const { default: ban } = await import("../src/interactions/applicationCommands/mod/ban.ts");
        const { default: tag } = await import("../src/interactions/applicationCommands/util/tag.ts");
        const { default: audit } = await import("../src/interactions/applicationCommands/mod/audit.ts");
        const { default: balance } = await import("../src/interactions/applicationCommands/economy/balance.ts");
        expect(isAudited(ban, command("ban", null))).toBe(true);
        expect(isAudited(tag, command("tag", "create"))).toBe(true);
        expect(isAudited(tag, command("tag", "get"))).toBe(false);
        expect(isAudited(audit, command("audit", null))).toBe(false);
        expect(isAudited(balance, command("balance", null))).toBe(false);
    });

    test("commands are stored with their arguments, and shown as they were run", async () => {
        const { commandAction, commandPath, describeAudit } = await import("../src/util/StaffAudit.ts");
        const ban = commandAction(command("ban", null, [{ name: "user", type: 6, value: "1" }, { name: "reason", type: 3, value: "see https://discord.com/api/webhooks/9/tok" }, { name: "days", type: 4, value: 2 }]));
        const { USER, STRING, INTEGER } = ApplicationCommandOptionTypes;
        expect(ban).toEqual({ type: "command", kind: "chat", name: "ban", path: [], args: [{ name: "user", type: USER, value: "1" }, { name: "reason", type: STRING, value: "see webhook 9" }, { name: "days", type: INTEGER, value: 2 }] });
        expect(describeAudit(ban)).toBe("`/ban` user: <@1> reason: see webhook 9 days: 2");
        expect(describeAudit(commandAction(command("logging", "add", [{ name: "channel", type: 7, value: "2" }])))).toBe("`/logging add` channel: <#2>");
        expect(describeAudit(commandAction({ data: { type: 2, name: "Inspect", targetID: "3" } } as never))).toBe("`Inspect` on <@3>");
        // a group's subcommand without options
        expect(commandPath([{ type: 2, name: "config", options: [{ type: 1, name: "reset" }] }] as never)).toEqual(["config", "reset"]);
    });

    test("every type can be shown, and ones it doesn't know don't break it", async () => {
        const { describeAudit } = await import("../src/util/StaffAudit.ts");
        const { LogEvents } = await import("../src/db/Models/LogEvent.ts");
        const { AutoPostingTypes } = await import("../src/db/Models/AutoPostingEntry.ts");
        const post = AutoPostingTypes.BIRB;
        const actions = [
            { type: "setting", setting: "level-up-announcements", value: true },
            { type: "setting", setting: "gone", value: true },
            { type: "webhook", command: "modlog", channel: "1" },
            { type: "modlog-reset" }, { type: "welcome-reset" }, { type: "welcome-set" },
            { type: "logging-cleared", count: 2, channel: null }, { type: "autoposting-cleared", count: 1, channel: "1" },
            { type: "logging-removed", event: LogEvents.MESSAGE_DELETE, channel: "1" },
            { type: "autoposting-removed", post, time: 5, channel: "1" }, { type: "autoposting-disabled", post, time: 5, channel: "1" }, { type: "autoposting-enabled", post, time: 5, channel: "1" },
            { type: "autoposting-disabled-all", count: 3 }, { type: "autoposting-enabled-all", count: 3 },
            { type: "selfrole-added", role: "1" }, { type: "selfrole-removed", role: "1" },
        ] as const;
        for (const action of actions) expect(describeAudit(action), action.type).not.toContain("undefined");
        expect(describeAudit({ type: "setting", setting: "level-up-announcements", value: true })).toStartWith("Changed **");
        expect(describeAudit({ type: "logging-removed", event: LogEvents.MESSAGE_DELETE, channel: "1" })).toBe("Stopped logging **Message Delete** in <#1>");
        expect(describeAudit({ type: "from-the-future" } as never)).toContain("`from-the-future`");
    });
});

test("/links/invite sends them to discord's invite, keeping the state", async () => {
    const { createRouter } = await import("../src/api/index.ts");
    const { discordInviteURL } = await import("../src/util/Constants.ts");
    const { default: Config } = await import("../src/config/Config.ts");
    const server = Bun.serve({ port: 0, hostname: "127.0.0.1", routes: createRouter({ user: { id: Config.client.id }, ready: true, guilds: new Map() } as never).toRoutes() });
    const location = async (query: string): Promise<string | null> => (await fetch(`${server.url.href}links/invite${query}`, { redirect: "manual" })).headers.get("location");
    expect(await location("?state=abc&guild=123")).toBe(discordInviteURL(Config.client.id, "abc", "123"));
    // the default is "bot"
    expect(new URL((await location(""))!).searchParams.get("state")).toBe("eyJkIjoxNjc2ODEzNTMxNjA5LCJzIjoiYm90In0");
    await server.stop(true);
});

test("bugsink links", async () => {
    const { bugsinkLink } = await import("../src/util/ErrorReporting.ts");
    const id = "ec904c13f20e4d319465f6fc3ffa37a2";
    expect(bugsinkLink(id, "https://key@bugsink.example.com/3")).toBe("https://bugsink.example.com/issues/event/ec904c13-f20e-4d31-9465-f6fc3ffa37a2/");
    // hosted under a path, or on a port
    expect(bugsinkLink(id, "https://key@example.com:8000/bugsink/3")).toBe("https://example.com:8000/bugsink/issues/event/ec904c13-f20e-4d31-9465-f6fc3ffa37a2/");
    expect(bugsinkLink(id, null)).toBeNull();
    expect(bugsinkLink("dev.abc", "https://key@bugsink.example.com/3")).toBeNull();
});

describe("Games", () => {
    test("coinflip", async () => {
        const { coinflip } = await import("../src/util/Games.ts");
        expect(coinflip(100, "heads", () => 0.01)).toEqual({ payout: 0, result: "edge" });
        expect(coinflip(100, "heads", () => 0.1)).toEqual({ payout: 200, result: "heads" });
        expect(coinflip(100, "heads", () => 0.9)).toEqual({ payout: 0, result: "tails" });
    });

    test("slots pay out", async () => {
        const { slotsPayout } = await import("../src/util/Games.ts");
        expect(slotsPayout(["crown", "crown", "crown"], 10)).toBe(3000);
        expect(slotsPayout(["cookie", "tea", "cookie"], 10)).toBe(10);
        expect(slotsPayout(["cookie", "tea", "bell"], 10)).toBe(0);
    });

    test("every game keeps a little on average", async () => {
        const { EDGE_CHANCE, rouletteMultiplier, SlotSymbols, slotsPayout } = await import("../src/util/Games.ts");
        // worked out exactly, so it can't pass by luck
        let slots = 0;
        const total = SlotSymbols.reduce((sum, { weight }) => sum + weight, 0);
        for (const a of SlotSymbols) for (const b of SlotSymbols) for (const c of SlotSymbols) slots += (a.weight * b.weight * c.weight / total ** 3) * slotsPayout([a.item, b.item, c.item], 1);
        expect(slots).toBeLessThan(0.95);
        expect(slots).toBeGreaterThan(0.85);
        expect((1 - EDGE_CHANCE) / 2 * 2).toBeLessThan(1);
        for (let bullets = 1; bullets <= 5; bullets++) expect((6 - bullets) / 6 * rouletteMultiplier(bullets)).toBeLessThan(1);
    });
});

describe("Earning", () => {
    test("places to search", async () => {
        const { Places, pickPlaces } = await import("../src/util/Earning.ts");
        for (let i = 0; i < 200; i++) {
            const sfw = pickPlaces(false), nsfw = pickPlaces(true);
            expect(sfw.some(id => Places[id].nsfw)).toBe(false);
            expect(nsfw.some(id => Places[id].nsfw)).toBe(true);
            expect(new Set(sfw).size).toBe(3);
            expect(new Set(nsfw).size).toBe(3);
        }
    });

    test("rolls", async () => {
        const { Places, rollBeg, rollSearch } = await import("../src/util/Earning.ts");
        const { isNSFWItem } = await import("../src/util/Items.ts");
        const found = rollSearch("toy-drawer", () => 0.05);
        expect(found.type === "item" && isNSFWItem(found.item)).toBe(true);
        expect(rollSearch("couch", () => 0.5)).toEqual({ coins: Places.couch.coins[0] + Math.floor(0.5 * 31), type: "coins" });
        expect(rollSearch("couch", () => 0.99)).toEqual({ type: "nothing" });
        expect(rollBeg(false, () => 0.9)).toBe(0);
    });

    test("every place has text", async () => {
        const { Places } = await import("../src/util/Earning.ts");
        const { default: en } = await import("../src/i18n/en/index.ts");
        for (const id of Object.keys(Places)) expect(en.commands.search.places[id as keyof typeof en.commands.search.places], id).toBeDefined();
    });
});
