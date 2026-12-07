import { beforeAll, describe, expect, test } from "bun:test";

// only with MAIDBOYE_TEST_DATABASE_URL and MAIDBOYE_TEST_REDIS_URL, see preload.ts. `docker compose run --rm tests` sets them up
const enabled = process.env.MAIDBOYE_TEST_DATABASE_URL !== undefined;

const { default: DB } = await import("../src/db/DB.ts");
const { default: Redis } = await import("../src/db/Redis.ts");
const { default: GuildConfig } = await import("../src/db/Models/GuildConfig.ts");
const { default: UserConfig, MAX_PARTNERS } = await import("../src/db/Models/UserConfig.ts");
const { default: ModLog, ModLogType } = await import("../src/db/Models/ModLog.ts");
const { default: Warning } = await import("../src/db/Models/Warning.ts");
const { default: LogEvent, LogEvents } = await import("../src/db/Models/LogEvent.ts");
const { default: State } = await import("../src/util/State.ts");
const { purgeGuild } = await import("../src/util/GuildCleanup.ts");
const { recordSnipe } = await import("../src/util/Snipes.ts");
const { decrypt } = await import("../src/util/Encryption.ts");
const { default: Vote } = await import("../src/db/Models/Vote.ts");
const { createRouter } = await import("../src/api/index.ts");
const { createHmac } = await import("node:crypto");

const GUILD = "100000000000000001", OTHER_GUILD = "100000000000000002";
const USER = "200000000000000001", OTHER_USER = "200000000000000002";
const user = (n: number): string => `3000000000000000${String(n).padStart(2, "0")}`;

describe.skipIf(!enabled)("database", () => {
    beforeAll(async () => {
        const tables = await DB<Array<{ table_name: string }>>`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name != 'schema_migrations'`;
        await DB.unsafe(`TRUNCATE ${tables.map(({ table_name }) => `"${table_name}"`).join(", ")} CASCADE`);
        await Redis.send("FLUSHDB", []);
    });

    describe("GuildConfig", () => {
        test("rows are only made when asked", async () => {
            expect(await GuildConfig.get(GUILD, false)).toBeNull();
            const gConfig = await GuildConfig.get(GUILD);
            expect(gConfig.id).toBe(GUILD);
            expect(await GuildConfig.get(GUILD, false)).not.toBeNull();
        });

        test("tags are stored as objects", async () => {
            const gConfig = await GuildConfig.get(GUILD);
            expect(await gConfig.createTag("hello", "world", USER)).toBe("created");
            expect(await gConfig.createTag("hello", "again", USER)).toBe("exists");
            const [{ type }] = await DB<[{ type: string }]>`SELECT jsonb_typeof(tags->'hello') AS type FROM guilds WHERE id = ${GUILD}`;
            expect(type).toBe("object");
            expect((await gConfig.reload()).tags.hello?.content).toBe("world");
        });
    });

    describe("UserConfig", () => {
        test("xp gains at the same time all count", async () => {
            const gains = await Promise.all(Array.from({ length: 10 }, async () => UserConfig.addXP(USER, GUILD)));
            const xp = await UserConfig.getXP(USER, GUILD);
            expect(xp).toBe(Math.max(...gains));
            expect(xp).toBeGreaterThanOrEqual(50);
            expect(xp).toBeLessThanOrEqual(140);
            expect(await Redis.get(`leveling:${USER}:${GUILD}`)).toBe(String(xp));
        });

        test("api keys are checked against their hash", async () => {
            await UserConfig.get(USER);
            await DB`UPDATE users SET apikey = ${new Bun.CryptoHasher("sha256").update("key:with:colons").digest("hex")} WHERE id = ${USER}`;
            expect((await UserConfig.getByIDAndAPIKey(USER, "key:with:colons"))?.id).toBe(USER);
            expect(await UserConfig.getByIDAndAPIKey(USER, "wrong")).toBeNull();
            expect(await UserConfig.getByIDAndAPIKey(OTHER_USER, "key:with:colons")).toBeNull();
        });

        test("marriages go both ways, and stop at the limit", async () => {
            expect(await UserConfig.marry(USER, OTHER_USER)).toBe("married");
            expect(await UserConfig.marry(USER, OTHER_USER)).toBe("already");
            expect((await UserConfig.get(OTHER_USER)).marriagePartners).toEqual([USER]);
            for (let i = 1; i < MAX_PARTNERS; i++) expect(await UserConfig.marry(USER, user(i))).toBe("married");
            expect(await UserConfig.marry(USER, user(99))).toBe("limit");
            expect(await UserConfig.divorce(USER, OTHER_USER)).toBe(true);
            expect((await UserConfig.get(OTHER_USER)).marriagePartners).toEqual([]);
        });
    });

    describe("ModLog", () => {
        test("cases made at the same time get their own numbers", async () => {
            const entries = await Promise.all(Array.from({ length: 8 }, async () => ModLog.createNext({ type: ModLogType.KICK, guild_id: OTHER_GUILD, target_id: USER, blame_id: OTHER_USER, reason: "test", reason_hidden: false })));
            expect(entries.map(entry => entry.caseID).toSorted((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
            expect(await ModLog.getNextID(OTHER_GUILD)).toBe(9);
        });
    });

    describe("Warning", () => {
        const make = async (): Promise<InstanceType<typeof Warning>> => {
            const warning = await Warning.createNext({ id: crypto.randomUUID(), guild_id: GUILD, user_id: OTHER_USER, blame_id: USER, reason: "test" });
            await ModLog.createNext({ type: ModLogType.WARNING, guild_id: GUILD, target_id: OTHER_USER, blame_id: USER, reason: "test", reason_hidden: false, warning_id: warning.id });
            return warning;
        };

        test("numbers are per user, and close gaps", async () => {
            await UserConfig.createIfNotExists(OTHER_USER);
            const warnings = await Promise.all([make(), make(), make()]);
            expect(warnings.map(warning => warning.warningID).toSorted()).toEqual([1, 2, 3]);
            const second = warnings.find(warning => warning.warningID === 2)!;
            await DB`UPDATE modlog SET deleted = TRUE WHERE warning_id = ${second.id}`;
            expect((await Warning.getForUser(GUILD, OTHER_USER)).map(warning => warning.warningID)).toEqual([1, 3]);
            // the deleted one moves out of the way
            expect((await make()).warningID).toBe(3);
            expect((await Warning.getForUser(GUILD, OTHER_USER)).map(warning => warning.warningID)).toEqual([1, 2, 3]);
            expect((await Warning.get(second.id))?.warningID).toBe(-1);
        });

        test("new warnings aren't cleaned up before their modlog entry is made", async () => {
            const warning = await Warning.createNext({ id: crypto.randomUUID(), guild_id: GUILD, user_id: USER, blame_id: OTHER_USER, reason: "test" });
            // what a second /warn or /warnings would do in between
            expect((await Warning.getForUser(GUILD, USER)).map(w => w.id)).toContain(warning.id);
            await ModLog.createNext({ type: ModLogType.WARNING, guild_id: GUILD, target_id: USER, blame_id: OTHER_USER, reason: "test", reason_hidden: false, warning_id: warning.id });
            const old = await Warning.createNext({ id: crypto.randomUUID(), guild_id: GUILD, user_id: USER, blame_id: OTHER_USER, reason: "old" });
            await DB`UPDATE warnings SET created_at = NOW() - INTERVAL '1 hour' WHERE id = ${old.id}`;
            expect((await Warning.getForUser(GUILD, USER)).map(w => w.id)).toEqual([warning.id]);
            expect(await Warning.get(old.id)).toBeNull();
        });
    });

    test("states round trip their extra values through redis", async () => {
        const state = State.new(USER, "test", "thing").with("page", 2).with("name", "a b").with("on", false).with("nothing", null);
        await state.saveNamesAndTypes();
        expect(await State.fullDecode(state.encode())).toEqual({ user: USER, command: "test", action: "thing", id: 0, page: 2, name: "a b", on: false, nothing: null });
    });

    test("snipes keep the newest three, encrypted", async () => {
        await GuildConfig.get(OTHER_GUILD);
        for (let i = 0; i < 5; i++) await recordSnipe("delete", OTHER_GUILD, "400000000000000001", { author: OTHER_USER, content: `message ${i}`, ref: null, time: i });
        const list = await Redis.send("LRANGE", ["snipe:delete:400000000000000001", "0", "-1"]) as Array<string>;
        expect(list.length).toBe(3);
        expect((JSON.parse(decrypt(list[0]!)) as { content: string }).content).toBe("message 4");
    });

    test("purging a guild leaves the others alone", async () => {
        await LogEvent.create({ event: LogEvents.ALL, channel_id: "400000000000000002", webhook_id: "500000000000000001", webhook_token: "token", guild_id: GUILD });
        await Redis.set(`invites:${GUILD}:abc`, "1");
        await purgeGuild(GUILD);
        expect(await GuildConfig.get(GUILD, false)).toBeNull();
        expect(await GuildConfig.get(OTHER_GUILD, false)).not.toBeNull();
        expect((await LogEvent.getAll(GUILD)).length).toBe(0);
        expect(await Redis.get(`leveling:${USER}:${GUILD}`)).toBeNull();
        expect(await Redis.get(`invites:${GUILD}:abc`)).toBeNull();
        expect(Object.keys((await UserConfig.get(USER)).levels)).not.toContain(GUILD);
        expect(await ModLog.getNextID(OTHER_GUILD)).toBe(9);
    });

    describe("votes", () => {
        const later = (): Date => new Date(Date.now() + 12 * 60 * 60_000);

        test("repeats are ignored", async () => {
            expect(await Vote.create({ list: "topgg", user: user(1), externalID: "v1", expiresAt: later() })).not.toBeNull();
            expect(await Vote.create({ list: "topgg", user: user(1), externalID: "v1", expiresAt: later() })).toBeNull();
            expect(await Vote.create({ list: "discordbotlist", user: user(1), expiresAt: later() })).not.toBeNull();
            expect(await Vote.create({ list: "discordbotlist", user: user(1), expiresAt: later() })).toBeNull();
            const [first, second] = await Promise.all([Vote.create({ list: "discordlist", user: user(1), expiresAt: later() }), Vote.create({ list: "discordlist", user: user(1), expiresAt: later() })]);
            expect([first, second].filter(vote => vote !== null).length).toBe(1);
            expect(await Vote.getCount(user(1))).toBe(3);
        });

        test("the latest on each list, and the leaderboard", async () => {
            await DB`UPDATE votes SET created_at = NOW() - INTERVAL '40 days' WHERE user_id = ${user(1)} AND list = 'discordbotlist'`;
            await Vote.create({ list: "topgg", user: user(2), externalID: "v2", expiresAt: later() });
            expect(Object.keys(await Vote.getLatest(user(1))).sort()).toEqual(["discordbotlist", "discordlist", "topgg"]);
            expect((await Vote.getLeaderboard(1, 10)).values).toEqual([{ user: user(1), votes: 3 }, { user: user(2), votes: 1 }]);
            // the month only counts this month's, so the 40 day old one is left out unless it's early in the month
            const month = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
            expect((await Vote.getLeaderboard(1, 10, month)).values[0]).toEqual({ user: user(1), votes: 2 });
            expect((await Vote.getLeaderboard(2, 1)).values).toEqual([{ user: user(2), votes: 1 }]);
        });

        test("a top.gg webhook through the api", async () => {
            process.env.MAIDBOYE_VOTES_TOPGG = "whs_test";
            const client = { user: { id: "100000000000000099" }, ready: true, getUser: async () => null, guilds: new Map() } as never;
            const server = Bun.serve({ port: 0, hostname: "127.0.0.1", routes: createRouter(client).toRoutes() });
            const body = JSON.stringify({ type: "vote.create", data: { id: "v3", weight: 1, expires_at: later().toISOString(), project: { platform_id: "100000000000000099" }, user: { platform_id: user(3) } } });
            const time = Math.floor(Date.now() / 1000);
            const send = async (signature: string): Promise<number> => (await fetch(`${server.url.href}votes/topgg`, { method: "POST", body, headers: { "x-topgg-signature": signature } })).status;
            const signature = `t=${time},v1=${createHmac("sha256", "whs_test").update(`${time}.${body}`).digest("hex")}`;
            expect(await send(signature)).toBe(204);
            expect(await send(signature)).toBe(204);
            expect(await send(`t=${time},v1=${"0".repeat(64)}`)).toBe(401);
            expect(await Vote.getCount(user(3))).toBe(1);
            delete process.env.MAIDBOYE_VOTES_DISCORD_BOT_LIST;
            expect((await fetch(`${server.url.href}votes/discordbotlist`, { method: "POST", body: "{}" })).status).toBe(404);
            await server.stop(true);
        });

        test("deleting their data takes their votes", async () => {
            expect(await Vote.deleteForUser(user(1))).toBe(3);
            expect(await Vote.getCount(user(1))).toBe(0);
        });
    });
});
