import { beforeAll, describe, expect, test } from "bun:test";

// only with MAIDBOYE_TEST_DATABASE_URL and MAIDBOYE_TEST_REDIS_URL, see preload.ts. `docker compose run --rm tests` sets them up
const enabled = process.env.MAIDBOYE_TEST_DATABASE_URL !== undefined;

const { default: DB } = await import("../src/db/DB.ts");
const { default: Redis } = await import("../src/db/Redis.ts");
const { default: GuildConfig } = await import("../src/db/Models/GuildConfig.ts");
const { default: Webhook } = await import("../src/db/Models/Webhook.ts");
const { default: UserConfig, MAX_PARTNERS } = await import("../src/db/Models/UserConfig.ts");
const { default: ModLog, ModLogType } = await import("../src/db/Models/ModLog.ts");
const { default: Warning } = await import("../src/db/Models/Warning.ts");
const { default: LogEvent, LogEvents } = await import("../src/db/Models/LogEvent.ts");
const { default: State } = await import("../src/util/State.ts");
const { purgeGuild } = await import("../src/util/GuildCleanup.ts");
const { recordSnipe } = await import("../src/util/Snipes.ts");
const { decrypt } = await import("../src/util/Encryption.ts");
const { default: Vote } = await import("../src/db/Models/Vote.ts");
const { takeDueReminders } = await import("../src/util/Votes.ts");
const { createRouter } = await import("../src/api/index.ts");
const { createHmac } = await import("node:crypto");
const { ApplicationCommandOptionTypes } = await import("oceanic.js");
const { addCoins, claim, formatCoins, getBalance, getCoinLeaderboard, getCurrency, getEconomyLog, transfer, voterBadges } = await import("../src/util/Economy.ts");
const { Economy } = await import("../src/util/Constants.ts");
const { deleteUserData } = await import("../src/util/DataDeletion.ts");
const { addItem, getInventory, getInventoryLog, openCrate, removeItem } = await import("../src/util/Items.ts");
const { useItem } = await import("../src/util/ItemUses.ts");
const { settle } = await import("../src/util/Games.ts");
const { MessageCommands } = await import("../src/util/MessageCommands.ts");
const { Achievements, bumpStat, checkAchievements, getProgress, getUnlocked, unlockedText } = await import("../src/util/Achievements.ts");
const { calcExp } = await import("../src/util/Leveling.ts");
const { AUDIT_RETENTION_DAYS, cleanupAuditLog, getAuditLog, recordAudit } = await import("../src/util/StaffAudit.ts");
const { default: Config } = await import("../src/config/Config.ts");
const { buyCosmetic, getOwnedCosmetics, getRankCardStyle, resetRankCardStyle, setRankCardStyle } = await import("../src/util/Cosmetics.ts");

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

    test("the staff audit log keeps the data, pages, filters and cleans up", async () => {
        const guild = "100000000000000003", client = {} as never;
        const member = (id: string): never => ({ id }) as never;
        for (let i = 0; i < 12; i++) await recordAudit(client, guild, member(i % 3 === 0 ? OTHER_USER : USER), { type: "selfrole-added", role: String(i) }, i === 11);
        const ban = { type: "command" as const, kind: "chat" as const, name: "ban", path: [], args: [{ name: "user", type: ApplicationCommandOptionTypes.USER, value: USER }, { name: "days", type: ApplicationCommandOptionTypes.INTEGER, value: 2 }] };
        await recordAudit(client, guild, member(USER), ban);
        const first = await getAuditLog(guild, null, 1, 10);
        expect(first.total).toBe(13);
        // made in the same millisecond, so the order between them isn't checked
        const all = [...first.values, ...(await getAuditLog(guild, null, 2, 10)).values];
        expect(all.find(entry => entry.action.type === "command")).toMatchObject({ action: ban, failed: false, userID: USER });
        const [{ kind }] = await DB<[{ kind: string }]>`SELECT jsonb_typeof(data) AS kind FROM audit_log WHERE guild_id = ${guild} AND type = 'command'`;
        expect(kind).toBe("object");
        expect(all.find(entry => entry.action.type === "selfrole-added" && entry.action.role === "11")).toMatchObject({ failed: true });
        const theirs = await getAuditLog(guild, OTHER_USER, 1, 10);
        expect(theirs.total).toBe(4);
        expect(theirs.values.every(entry => entry.userID === OTHER_USER)).toBe(true);
        expect((await getAuditLog(OTHER_GUILD, null, 1, 10)).total).toBe(0);
        await DB`UPDATE audit_log SET created_at = NOW() - ${`${AUDIT_RETENTION_DAYS + 1} days`}::INTERVAL WHERE guild_id = ${guild} AND data->>'role' = '0'`;
        expect(await cleanupAuditLog()).toBe(1);
        expect((await getAuditLog(guild, null, 1, 10)).total).toBe(12);
        // the page buttons carry the filter
        const { getPage } = await import("../src/interactions/applicationCommands/mod/audit.ts");
        const page = await getPage({ guildID: guild, user: { id: USER } } as never, OTHER_USER, 1);
        const next = (page.components as Array<{ components: Array<{ customID: string }> }>)[0]!.components[2]!.customID;
        expect(await State.fullDecode(next)).toMatchObject({ user: USER, command: "audit", action: "nav", target: OTHER_USER, page: 1, dir: 1 });
    });

    test("purging a guild leaves the others alone", async () => {
        await Webhook.save({ id: "500000000000000001", guildID: GUILD, channelID: "400000000000000002", token: "token", applicationID: null }, true);
        await LogEvent.create({ event: LogEvents.ALL, channel_id: "400000000000000002", webhook_id: "500000000000000001", guild_id: GUILD });
        await Redis.set(`invites:${GUILD}:abc`, "1");
        await DB`INSERT INTO audit_log ${DB({ id: crypto.randomUUID(), guild_id: GUILD, user_id: USER, type: "welcome-set" })}`;
        await purgeGuild(GUILD);
        expect((await getAuditLog(GUILD, null, 1, 10)).total).toBe(0);
        expect(await GuildConfig.get(GUILD, false)).toBeNull();
        expect(await GuildConfig.get(OTHER_GUILD, false)).not.toBeNull();
        expect((await LogEvent.getAll(GUILD)).length).toBe(0);
        expect(await Webhook.get("500000000000000001")).toBeNull();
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
            const dms: Array<string> = [];
            const voter = { bot: false, createDM: async (): Promise<object> => ({ createMessage: async ({ content }: { content: string }): Promise<number> => dms.push(content) }) };
            const client = { user: { id: "100000000000000099" }, ready: true, getUser: async () => voter, guilds: new Map() } as never;
            const server = Bun.serve({ port: 0, hostname: "127.0.0.1", routes: createRouter(client).toRoutes() });
            const body = JSON.stringify({ type: "vote.create", data: { id: "v3", weight: 1, expires_at: later().toISOString(), project: { platform_id: "100000000000000099" }, user: { platform_id: user(3) } } });
            const time = Math.floor(Date.now() / 1000);
            const send = async (signature: string): Promise<number> => (await fetch(`${server.url.href}votes/topgg`, { method: "POST", body, headers: { "x-topgg-signature": signature } })).status;
            const signature = `t=${time},v1=${createHmac("sha256", "whs_test").update(`${time}.${body}`).digest("hex")}`;
            expect(await send(signature)).toBe(204);
            expect(await send(signature)).toBe(204);
            expect(await send(`t=${time},v1=${"0".repeat(64)}`)).toBe(401);
            expect(await Vote.getCount(user(3))).toBe(1);
            // the thank you isn't waited on
            for (let i = 0; i < 100 && dms.length === 0; i++) await Bun.sleep(10);
            expect(dms).toHaveLength(1);
            expect(dms[0]).toContain("Supporter");
            // they haven't turned reminders on, so they're told about them
            expect(dms[0]).toContain("Vote Reminders");
            delete process.env.MAIDBOYE_VOTES_DISCORD_BOT_LIST;
            expect((await fetch(`${server.url.href}votes/discordbotlist`, { method: "POST", body: "{}" })).status).toBe(404);
            await server.stop(true);
        });

        test("vote reminders, only for people who asked and only once", async () => {
            const ago = (hours: number): Date => new Date(Date.now() - hours * 60 * 60_000);
            const optIn = async (n: number): Promise<void> => {
                await (await UserConfig.get(user(n))).setPreference("VOTE_REMINDERS", true);
            };
            await optIn(40);
            await optIn(41);
            await optIn(42);
            await UserConfig.get(user(43));
            // two lists ready at once, and one that isn't yet
            await Vote.create({ list: "topgg", user: user(40), expiresAt: ago(0.1) });
            await Vote.create({ list: "discordplace", user: user(40), expiresAt: ago(0.2) });
            await Vote.create({ list: "discordlist", user: user(40), expiresAt: later() });
            // voted again since, so the old one doesn't count
            await Vote.create({ list: "topgg", user: user(41), expiresAt: ago(1) });
            await DB`UPDATE votes SET created_at = NOW() - INTERVAL '13 hours' WHERE user_id = ${user(41)}`;
            await Vote.create({ list: "topgg", user: user(41), expiresAt: later() });
            // ran out too long ago to be worth it
            await Vote.create({ list: "topgg", user: user(42), expiresAt: ago(7) });
            // never asked
            await Vote.create({ list: "topgg", user: user(43), expiresAt: ago(0.1) });

            const due = await takeDueReminders();
            expect([...due.keys()]).toEqual([user(40)]);
            expect(due.get(user(40))!.sort()).toEqual(["discordplace", "topgg"]);
            expect((await takeDueReminders()).size).toBe(0);

            // turning it on later still catches ones that ran out recently
            await (await UserConfig.get(user(43))).setPreference("VOTE_REMINDERS", true);
            expect([...(await takeDueReminders()).keys()]).toEqual([user(43)]);
            for (const n of [40, 41, 42, 43]) await Vote.deleteForUser(user(n));
        });

        test("deleting their data takes their votes", async () => {
            expect(await Vote.deleteForUser(user(1))).toBe(3);
            expect(await Vote.getCount(user(1))).toBe(0);
        });
    });

    describe("economy", () => {
        test("the top.gg vote paid out, and unlocked its achievement", async () => {
            expect(await getBalance(user(3))).toBe(Economy.vote + Achievements.voter.reward);
        });

        test("coins can't go below zero, and everything is logged", async () => {
            expect(await addCoins(user(10), 100, "test")).toBe(100);
            expect(await addCoins(user(10), -150, "test")).toBeNull();
            expect(await addCoins(user(10), -40, "test")).toBe(60);
            const log = await DB<Array<{ amount: number; balance: number }>>`SELECT amount, balance FROM economy_log WHERE user_id = ${user(10)} ORDER BY balance DESC`;
            expect([...log]).toEqual([{ amount: 100, balance: 100 }, { amount: -40, balance: 60 }]);
        });

        test("giving coins", async () => {
            expect(await transfer(user(10), user(11), 100)).toBeNull();
            expect(await transfer(user(10), user(11), 50)).toBe(10);
            expect(await getBalance(user(11))).toBe(50);
            // two at once can't spend the same coins twice
            const results = await Promise.all([transfer(user(11), user(12), 40), transfer(user(11), user(12), 40)]);
            expect(results.filter(left => left !== null)).toEqual([10]);
            expect(await getBalance(user(12))).toBe(40);
        });

        test("daily streaks and cooldowns", async () => {
            const first = await claim(user(13), "daily");
            expect(first).toMatchObject({ ok: true, amount: Economy.daily, streak: 1 });
            expect((await claim(user(13), "daily")).ok).toBe(false);
            // claimed yesterday, so the streak goes on
            await DB`UPDATE users SET daily_at = NOW() - INTERVAL '25 hours' WHERE id = ${user(13)}`;
            expect(await claim(user(13), "daily")).toMatchObject({ ok: true, amount: Economy.daily + Economy.dailyStreak, streak: 2 });
            // missed more than a day, so it starts over
            await DB`UPDATE users SET daily_at = NOW() - INTERVAL '3 days' WHERE id = ${user(13)}`;
            expect(await claim(user(13), "daily")).toMatchObject({ ok: true, streak: 1 });
            expect(await claim(user(13), "chores", () => 20)).toMatchObject({ ok: true, amount: 20 });
        });

        test("the coin leaderboard and badges", async () => {
            const { values } = await getCoinLeaderboard(1, 2);
            expect(values).toEqual([{ user: user(3), balance: Economy.vote + Achievements.voter.reward }, { user: user(13), balance: Economy.daily * 3 + Economy.dailyStreak + 20 }]);
            expect(await voterBadges(user(3))).toHaveLength(1);
            expect(await voterBadges(user(13))).toEqual([]);
        });

        test("history in the order it happened, even when it's all at once", async () => {
            // one transaction, so every row gets the same time
            await DB.begin(async () => {
                for (const amount of [250, 500, 1500]) await addCoins(user(14), amount, "test");
            });
            const { values } = await getEconomyLog(user(14), 1, 10);
            expect(new Set(values.map(entry => entry.createdAt.getTime())).size).toBe(1);
            expect(values.map(entry => entry.balance)).toEqual([2250, 750, 250]);
        });

        test("the coin leaderboard for only some people, like a server's members", async () => {
            const all = await getCoinLeaderboard(1, 100);
            const members = new Set([user(13)]);
            const { values, total } = await getCoinLeaderboard(1, 2, id => members.has(id));
            expect(total).toBe(1);
            expect(values).toEqual(all.values.filter(entry => entry.user === user(13)));
            expect((await getCoinLeaderboard(2, 2, id => members.has(id))).values).toEqual([]);
        });

        test("a server's currency", async () => {
            const gConfig = await GuildConfig.get(GUILD);
            await gConfig.edit({ currency_name: "paws", currency_emoji: "🐾" });
            expect(formatCoins(5, await getCurrency(GUILD))).toBe("🐾 **5** paws");
            expect((await getCurrency(null)).name).toBe("pawprints");
        });

        test("the vote crate from the top.gg vote, and opening it", async () => {
            expect(await getInventory(user(3))).toEqual([{ item: "vote-crate", amount: 1 }]);
            expect(await openCrate(user(3), "vote-crate", 2)).toBeNull();
            const found = await openCrate(user(3), "vote-crate");
            expect(found).toHaveLength(3);
            const inventory = await getInventory(user(3));
            expect(inventory.some(entry => entry.item === "vote-crate")).toBe(false);
            expect(inventory.reduce((sum, entry) => sum + entry.amount, 0)).toBe(3);
        });

        test("items can't go below zero, and every change is logged", async () => {
            expect(await addItem(user(13), "cookie", 2, "test")).toBe(2);
            expect(await removeItem(user(13), "cookie", 3, "test")).toBe(false);
            expect(await removeItem(user(13), "cookie", 1, "test")).toBe(true);
            expect(await removeItem(user(13), "cookie", 1, "test")).toBe(true);
            expect(await getInventory(user(13))).toEqual([]);
            expect((await getInventoryLog(user(13), 1, 10)).values.map(entry => [entry.amount, entry.total])).toEqual([[-1, 0], [-1, 1], [2, 2]]);
        });

        test("cosmetics are bought once, and only what they own can be worn", async () => {
            expect(await buyCosmetic(user(20), "accent-pink")).toBeNull();
            expect(await getOwnedCosmetics(user(20))).toEqual([]);
            await addCoins(user(20), 2000, "test");
            expect(await buyCosmetic(user(20), "accent-pink")).toBe(500);
            expect(await buyCosmetic(user(20), "accent-pink")).toBe("owned");
            expect(await getBalance(user(20))).toBe(500);
            expect(await getOwnedCosmetics(user(20))).toEqual(["accent-pink"]);
            // cosmetics aren't items
            expect(await getInventory(user(20))).toEqual([]);
            expect(await getRankCardStyle(user(20))).toEqual({ accent: null, background: null });
            await setRankCardStyle(user(20), "accent", "accent-pink");
            await setRankCardStyle(user(20), "background", "background-ocean");
            expect(await getRankCardStyle(user(20))).toEqual({ accent: "accent-pink", background: "background-ocean" });
            await setRankCardStyle(user(20), "background", null);
            expect(await getRankCardStyle(user(20))).toEqual({ accent: "accent-pink", background: null });
            await resetRankCardStyle(user(20));
            expect(await getRankCardStyle(user(20))).toEqual({ accent: null, background: null });
        });

        test("using items keeps, uses up, or gives them away", async () => {
            await addItem(user(21), "spray-bottle", 1, "test");
            await addItem(user(21), "cookie", 1, "test");
            await addItem(user(21), "jockstrap", 1, "test");
            expect(await useItem(user(21), "spray-bottle", user(22))).toBe(true);
            expect(await useItem(user(21), "cookie", user(22))).toBe(true);
            expect(await useItem(user(21), "jockstrap", user(22))).toBe(true);
            expect(await getInventory(user(21))).toEqual([{ item: "spray-bottle", amount: 1 }]);
            expect(await getInventory(user(22))).toEqual([{ item: "jockstrap", amount: 1 }]);
            expect((await getInventoryLog(user(22), 1, 10)).values[0]).toMatchObject({ item: "jockstrap", amount: 1, reason: `gift:${user(21)}` });
            expect(await useItem(user(21), "cookie", user(22))).toBe(false);
        });

        test("bets are taken and paid out together", async () => {
            expect(await settle(user(23), "slots", 50, 100)).toBeNull();
            await addCoins(user(23), 100, "test");
            expect(await settle(user(23), "slots", 50, 0)).toBe(50);
            expect(await settle(user(23), "coinflip", 50, 100)).toBe(100);
            const log = await DB<Array<{ amount: number; reason: string }>>`SELECT amount, reason FROM economy_log WHERE user_id = ${user(23)} ORDER BY reason`;
            expect([...log]).toEqual([{ amount: -50, reason: "game:coinflip" }, { amount: 100, reason: "game:coinflip:win" }, { amount: -50, reason: "game:slots" }, { amount: 100, reason: "test" }]);
        });

        test("developer message commands", async () => {
            const sent: Array<string> = [];
            const client = { user: { id: "100000000000000099" }, rest: { channels: { createMessage: async (_channel: string, { content }: { content: string }) => sent.push(content) } } } as never;
            if (MessageCommands.commands.size === 0) await MessageCommands.load();
            const run = async (content: string, author = Config.developers[0]!): Promise<boolean> => MessageCommands.run(client, { author: { id: author }, channelID: "1", id: "2", content: `<@100000000000000099> ${content}` } as never);
            expect(await run("coins <@300000000000000024> 500")).toBe(true);
            expect(await getBalance(user(24))).toBe(500);
            expect(await run("coins 300000000000000024 -600")).toBe(true);
            expect(sent.at(-1)).toContain("only has 500");
            expect(await run("item 300000000000000024 cookie 3")).toBe(true);
            expect(await run("item 300000000000000024 cookie -2")).toBe(true);
            expect(await getInventory(user(24))).toEqual([{ item: "cookie", amount: 1 }]);
            await Redis.set(`cooldown:1:search:${user(24)}`, "");
            expect(await run("cooldowns 300000000000000024")).toBe(true);
            expect(await Redis.exists(`cooldown:1:search:${user(24)}`)).toBe(false);
            // only for developers, and unknown ones fall through to the rest of the message handling
            expect(await run("coins 300000000000000024 500", user(24))).toBe(false);
            expect(await run("make me")).toBe(false);
            expect(MessageCommands.get("EVAL")?.name).toBe("eval");
            expect(await run("devhelp")).toBe(true);
            expect(sent.at(-1)).toContain("`eval [-d] [-s] [-r] <code>`");
            expect(await getBalance(user(24))).toBe(500);
        });

        test("achievements come from what they've done, and are only paid once", async () => {
            expect(await checkAchievements(user(25))).toEqual([]);
            await addCoins(user(25), 1000, "test");
            await DB`UPDATE users SET levels = jsonb_build_object(${GUILD}::TEXT, ${calcExp(5).total}::INT) WHERE id = ${user(25)}`;
            await bumpStat(user(25), "search", 3);
            expect((await checkAchievements(user(25))).toSorted()).toEqual(["balance-1k", "level-5"]);
            expect(await getBalance(user(25))).toBe(1000 + 100 + 250);
            expect((await getProgress(user(25)))["search-50"]).toBe(3);
            // two checks at once
            await bumpStat(user(25), "jackpot");
            const [a, b] = await Promise.all([checkAchievements(user(25)), checkAchievements(user(25))]);
            expect([...a, ...b]).toEqual(["jackpot"]);
            expect(await getBalance(user(25))).toBe(1350 + 2000);
            expect([...(await getUnlocked(user(25))).keys()].toSorted()).toEqual(["balance-1k", "jackpot", "level-5"]);
            await deleteUserData(user(25));
            expect((await getUnlocked(user(25))).size).toBe(0);
            expect((await getProgress(user(25)))["search-50"]).toBe(0);
        });

        test("lewd achievements are only said in nsfw channels", () => {
            const currency = { emoji: "E", name: "coins" };
            expect(unlockedText(["perform-10"], currency, false)).toBeNull();
            const text = unlockedText(["perform-10", "jackpot"], currency, false)!;
            expect(text).toContain("Jackpot");
            expect(text).not.toContain("Crowd Pleaser");
            expect(unlockedText(["perform-10"], currency, true)).toContain("Crowd Pleaser");
        });

        test("deleting their data takes their coins", async () => {
            await deleteUserData(user(13));
            expect(await getBalance(user(13))).toBe(0);
            const [{ count }] = await DB<[{ count: number }]>`SELECT COUNT(*)::INT AS count FROM economy_log WHERE user_id = ${user(13)}`;
            expect(count).toBe(0);
            expect(await getInventory(user(13))).toEqual([]);
        });
    });
});
