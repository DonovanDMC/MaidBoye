import { createHmac } from "node:crypto";

import { afterEach, describe, expect, spyOn, test } from "bun:test";

import { verifyJWT, verifySignature } from "../src/api/VoteVerify.ts";
import { BotLists, claimRun, getStats, isVoteList, postStats, UntrackedVoteLists, VoteLists, type ReadVote, type VoteList } from "../src/util/BotLists.ts";

import type MaidBoye from "../src/Client.ts";

const SECRET = "whs_test", BOT = "100000000000000001", USER = "200000000000000001";

const signature = (raw: string, time = Math.floor(Date.now() / 1000), secret = SECRET): string => `t=${time},v1=${createHmac("sha256", secret).update(`${time}.${raw}`).digest("hex")}`;
function jwt(payload: object, secret = SECRET, alg = "HS256"): string {
    const header = Buffer.from(JSON.stringify({ alg, typ: "JWT" })).toString("base64url");
    const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
    return `${header}.${body}.${createHmac("sha256", secret).update(`${header}.${body}`).digest("base64url")}`;
}

const read = (list: VoteList, headers: Record<string, string>, raw: string): ReadVote | Response => BotLists[list].votes.read({ bot: BOT, headers: new Headers(headers), raw, secret: SECRET });
const status = (result: ReadVote | Response): number => (result instanceof Response ? result.status : 200);
const signed = (header: string, body: object): [Record<string, string>, string] => {
    const raw = JSON.stringify(body);
    return [{ [header]: signature(raw) }, raw];
};

describe("signatures", () => {
    test("checked, and old ones refused", () => {
        const raw = "{\"type\":\"vote.create\"}";
        expect(verifySignature(signature(raw), raw, SECRET)).toBe(true);
        expect(verifySignature(signature(raw), `${raw} `, SECRET)).toBe(false);
        expect(verifySignature(signature(raw, undefined, "other"), raw, SECRET)).toBe(false);
        expect(verifySignature(signature(raw, Math.floor(Date.now() / 1000) - 301), raw, SECRET)).toBe(false);
        expect(verifySignature("garbage", raw, SECRET)).toBe(false);
    });

    test("jwts need our secret and HS256", () => {
        expect(verifyJWT(jwt({ user_id: USER }), SECRET)).toEqual({ user_id: USER });
        expect(verifyJWT(jwt({ user_id: USER }, "other"), SECRET)).toBeNull();
        expect(verifyJWT(jwt({ user_id: USER }, SECRET, "none"), SECRET)).toBeNull();
        expect(verifyJWT("not.a.jwt", SECRET)).toBeNull();
    });
});

describe("top.gg", () => {
    test("v1 votes", () => {
        expect(read("topgg", ...signed("x-topgg-signature", { type: "vote.create", data: { id: "808499215864008704", weight: 2, expires_at: "2026-02-09T12:47:14.2510149+00:00", project: { platform_id: BOT }, user: { platform_id: USER } } })))
            .toEqual({ test: false, user: USER, externalID: "808499215864008704", weight: 2, expiresAt: new Date("2026-02-09T12:47:14.251Z") });
    });

    test("v1 tests, and votes for other bots", () => {
        expect(read("topgg", ...signed("x-topgg-signature", { type: "webhook.test", data: { project: { platform_id: BOT }, user: { platform_id: USER } } }))).toEqual({ test: true, user: USER });
        expect(status(read("topgg", ...signed("x-topgg-signature", { type: "vote.create", data: { project: { platform_id: "1" }, user: { platform_id: USER } } })))).toBe(400);
    });

    test("legacy votes use the authorization header", () => {
        const raw = JSON.stringify({ bot: BOT, user: USER, type: "upvote", isWeekend: true, query: "" });
        expect(read("topgg", { authorization: SECRET }, raw)).toEqual({ test: false, user: USER, weight: 2 });
        expect(status(read("topgg", { authorization: "wrong" }, raw))).toBe(401);
        expect(status(read("topgg", {}, raw))).toBe(401);
    });
});

describe("authorization header lists", () => {
    test.each([
        ["discordbotlist", { admin: false, avatar: "abc", username: "someone", id: USER }, { test: false, user: USER }],
        ["discoverfluxpointdev", { user: { id: USER } }, { test: false, user: USER }],
        ["discordplace", { user: USER, test: true }, { test: true, user: USER }],
    ] as Array<[VoteList, object, ReadVote]>)("%s", (list, body, expected) => {
        expect(read(list, { authorization: SECRET }, JSON.stringify(body))).toEqual(expected);
        expect(status(read(list, { authorization: "nope" }, JSON.stringify(body)))).toBe(401);
        expect(status(read(list, { authorization: SECRET }, "{}"))).toBe(400);
        expect(status(read(list, { authorization: SECRET }, "not json"))).toBe(400);
    });
});

describe("signed lists", () => {
    test("bumped.gg", () => {
        expect(read("bumpedgg", ...signed("x-bumped-signature", { type: "vote.create", data: { id: "v1", weight: 2, expires_at: "2026-02-09T12:00:00.000Z", user: { id: USER } } })))
            .toEqual({ test: false, user: USER, externalID: "v1", weight: 2, expiresAt: new Date("2026-02-09T12:00:00.000Z") });
        expect(read("bumpedgg", ...signed("x-bumped-signature", { type: "webhook.test", data: { user: { id: USER } } }))).toMatchObject({ test: true, user: USER });
        // signed for someone else, or with nothing in it
        expect(status(read("bumpedgg", { "x-bumped-signature": signature("{}", undefined, "other") }, "{}"))).toBe(401);
        expect(status(read("bumpedgg", ...signed("x-bumped-signature", {})))).toBe(400);
    });

    test("discordplace.com", () => {
        expect(read("discordplacecom", ...signed("x-discordplace-signature", { id: "v2", userId: USER, nextVoteAt: "2026-02-09T12:00:00.000Z" })))
            .toEqual({ test: false, user: USER, externalID: "v2", expiresAt: new Date("2026-02-09T12:00:00.000Z") });
        expect(status(read("discordplacecom", { "x-bumped-signature": signature("{}") }, "{}"))).toBe(401);
    });
});

test("discordlist.gg", () => {
    expect(read("discordlist", {}, jwt({ user_id: USER, is_test: false }))).toEqual({ test: false, user: USER });
    expect(read("discordlist", {}, jwt({ user_id: USER, is_test: true }))).toEqual({ test: true, user: USER });
    // json, or a jwt signed some other way, proven by the header
    expect(read("discordlist", { authorization: SECRET }, JSON.stringify({ user_id: USER }))).toEqual({ test: false, user: USER });
    expect(read("discordlist", { authorization: SECRET }, jwt({ user_id: USER }, "theirs"))).toEqual({ test: false, user: USER });
    expect(status(read("discordlist", {}, jwt({ user_id: USER }, "theirs")))).toBe(401);
    expect(status(read("discordlist", {}, JSON.stringify({ user_id: USER })))).toBe(401);
});

test("the list of lists", () => {
    // what's saved with votes, so they can't change
    expect(VoteLists.map(list => list.key)).toEqual(["topgg", "discordbotlist", "discordlist", "discoverfluxpointdev", "discordplace", "bumpedgg", "discordplacecom"]);
    expect(UntrackedVoteLists.map(list => list.name)).toEqual(["discordbots.net", "discordextremelist.xyz"]);
    expect(Object.entries(BotLists).filter(([, list]) => "noSelfVote" in list && list.noSelfVote).map(([key]) => key)).toEqual(["discoverfluxpointdev", "discordplacecom"]);
    expect(isVoteList("topgg")).toBe(true);
    expect(isVoteList("discordbotsgg")).toBe(false);
});

describe("posting stats", () => {
    const client = {
        user: { id: BOT, username: "Maid Boye", avatarURL: () => "https://example.com/a.png" },
        guilds: Object.assign([{ shard: { id: 0 }, memberCount: 10 }, { shard: { id: 0 }, memberCount: 5 }], { size: 2 }),
        shards: Object.assign([{ id: 0, latency: 40 }], { size: 1 }),
    } as unknown as MaidBoye;
    let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, "fetch">> | undefined;
    afterEach(() => fetchSpy?.mockRestore());

    test("the numbers", () => {
        expect(getStats(client)).toMatchObject({ guilds: 2, shardCount: 1, shards: [2], latency: 40, userCount: 15, name: "Maid Boye" });
    });

    test("each list's method and body", async () => {
        const sent: Array<{ body: unknown; method: string; url: string }> = [];
        fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (url: string, init: RequestInit) => {
            sent.push({ url, method: init.method!, body: JSON.parse(init.body as string) });
            return new Response(null, { status: 204 });
        }) as unknown as typeof fetch);
        // the tokens aren't set in tests
        await postStats(client, { ...BotLists.discordplace, stats: { ...BotLists.discordplace.stats, token: () => "token" } });
        await postStats(client, { ...BotLists.topgg, stats: { ...BotLists.topgg.stats, token: () => "token" } });
        expect(sent).toEqual([
            { url: `https://api.discord.place/bots/${BOT}/stats`, method: "PATCH", body: { command_count: expect.any(Number) as number, server_count: 2 } },
            { url: `https://top.gg/api/bots/${BOT}/stats`, method: "POST", body: { server_count: 2, shard_count: 1, shards: [2] } },
        ]);
        // nothing without a token
        await postStats(client, BotLists.topgg);
        expect(sent).toHaveLength(2);
    });

    test("a failed post throws", async () => {
        fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async () => new Response(null, { status: 401, statusText: "Unauthorized" })) as unknown as typeof fetch);
        expect(postStats(client, { ...BotLists.topgg, stats: { ...BotLists.topgg.stats, token: () => "token" } })).rejects.toThrow("401");
    });

    test("discordplace.com every 5 minutes, discord.place every 6 hours, the rest every 15", () => {
        expect(BotLists.discordplacecom.stats.every).toBe(5 * 60_000);
        expect(BotLists.discordplace.stats.every).toBe(6 * 60 * 60_000);
        expect("every" in BotLists.topgg.stats).toBe(false);
    });
});

test.skipIf(process.env.MAIDBOYE_TEST_REDIS_URL === undefined)("a run is only claimed once per interval, across restarts", async () => {
    const name = `test:${Date.now()}`;
    expect(await claimRun(name, 60_000)).toBe(0);
    const left = await claimRun(name, 60_000);
    expect(left).toBeGreaterThan(55_000);
    expect(left).toBeLessThanOrEqual(60_000);
    expect(await claimRun(`${name}:other`, 60_000)).toBe(0);
});
