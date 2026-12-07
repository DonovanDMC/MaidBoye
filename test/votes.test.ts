import { createHmac } from "node:crypto";

import { describe, expect, test } from "bun:test";

import { readDiscordBotList, readDiscordList, readTopgg } from "../src/api/routes/votes.ts";
import { verifyJWT, verifyTopggSignature } from "../src/api/VoteVerify.ts";

const SECRET = "whs_test", BOT = "100000000000000001", USER = "200000000000000001";

const topggSignature = (raw: string, time = Math.floor(Date.now() / 1000), secret = SECRET): string => `t=${time},v1=${createHmac("sha256", secret).update(`${time}.${raw}`).digest("hex")}`;
function jwt(payload: object, secret = SECRET, alg = "HS256"): string {
    const header = Buffer.from(JSON.stringify({ alg, typ: "JWT" })).toString("base64url");
    const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
    return `${header}.${body}.${createHmac("sha256", secret).update(`${header}.${body}`).digest("base64url")}`;
}

describe("signatures", () => {
    test("top.gg's are checked, and old ones refused", () => {
        const raw = "{\"type\":\"vote.create\"}";
        expect(verifyTopggSignature(topggSignature(raw), raw, SECRET)).toBe(true);
        expect(verifyTopggSignature(topggSignature(raw), `${raw} `, SECRET)).toBe(false);
        expect(verifyTopggSignature(topggSignature(raw, undefined, "other"), raw, SECRET)).toBe(false);
        expect(verifyTopggSignature(topggSignature(raw, Math.floor(Date.now() / 1000) - 301), raw, SECRET)).toBe(false);
        expect(verifyTopggSignature("garbage", raw, SECRET)).toBe(false);
    });

    test("jwts need our secret and HS256", () => {
        expect(verifyJWT(jwt({ user_id: USER }), SECRET)).toEqual({ user_id: USER });
        expect(verifyJWT(jwt({ user_id: USER }, "other"), SECRET)).toBeNull();
        expect(verifyJWT(jwt({ user_id: USER }, SECRET, "none"), SECRET)).toBeNull();
        expect(verifyJWT("not.a.jwt", SECRET)).toBeNull();
    });
});

describe("top.gg", () => {
    const v1 = (body: object): [Headers, string] => {
        const raw = JSON.stringify(body);
        return [new Headers({ "x-topgg-signature": topggSignature(raw) }), raw];
    };

    test("v1 votes", () => {
        const [headers, raw] = v1({ type: "vote.create", data: { id: "808499215864008704", weight: 2, expires_at: "2026-02-09T12:47:14.2510149+00:00", project: { platform_id: BOT }, user: { platform_id: USER } } });
        expect(readTopgg(headers, raw, SECRET, BOT)).toEqual({ list: "topgg", test: false, user: USER, externalID: "808499215864008704", weight: 2, expiresAt: new Date("2026-02-09T12:47:14.251Z") });
    });

    test("v1 tests, and votes for other bots", () => {
        expect(readTopgg(...v1({ type: "webhook.test", data: { project: { platform_id: BOT }, user: { platform_id: USER } } }), SECRET, BOT)).toEqual({ list: "topgg", test: true, user: USER });
        expect((readTopgg(...v1({ type: "vote.create", data: { project: { platform_id: "1" }, user: { platform_id: USER } } }), SECRET, BOT) as Response).status).toBe(400);
    });

    test("legacy votes use the authorization header", () => {
        const raw = JSON.stringify({ bot: BOT, user: USER, type: "upvote", isWeekend: true, query: "" });
        expect(readTopgg(new Headers({ authorization: SECRET }), raw, SECRET, BOT)).toEqual({ list: "topgg", test: false, user: USER, weight: 2 });
        expect((readTopgg(new Headers({ authorization: "wrong" }), raw, SECRET, BOT) as Response).status).toBe(401);
        expect((readTopgg(new Headers(), raw, SECRET, BOT) as Response).status).toBe(401);
    });
});

test("discordbotlist.com", () => {
    const raw = JSON.stringify({ admin: false, avatar: "abc", username: "someone", id: USER });
    expect(readDiscordBotList(new Headers({ authorization: SECRET }), raw, SECRET)).toEqual({ list: "discordbotlist", test: false, user: USER });
    expect((readDiscordBotList(new Headers({ authorization: "nope" }), raw, SECRET) as Response).status).toBe(401);
    expect((readDiscordBotList(new Headers({ authorization: SECRET }), "{}", SECRET) as Response).status).toBe(400);
});

test("discordlist.gg", () => {
    expect(readDiscordList(new Headers(), jwt({ user_id: USER, is_test: false }), SECRET)).toEqual({ list: "discordlist", test: false, user: USER });
    expect(readDiscordList(new Headers(), jwt({ user_id: USER, is_test: true }), SECRET)).toEqual({ list: "discordlist", test: true, user: USER });
    // json, or a jwt signed some other way, proven by the header
    expect(readDiscordList(new Headers({ authorization: SECRET }), JSON.stringify({ user_id: USER }), SECRET)).toEqual({ list: "discordlist", test: false, user: USER });
    expect(readDiscordList(new Headers({ authorization: SECRET }), jwt({ user_id: USER }, "theirs"), SECRET)).toEqual({ list: "discordlist", test: false, user: USER });
    expect((readDiscordList(new Headers(), jwt({ user_id: USER }, "theirs"), SECRET) as Response).status).toBe(401);
    expect((readDiscordList(new Headers(), JSON.stringify({ user_id: USER }), SECRET) as Response).status).toBe(401);
});
