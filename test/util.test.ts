import { describe, expect, test } from "bun:test";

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
