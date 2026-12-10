import { ApplicationCommandOptionTypes, ApplicationCommandTypes } from "oceanic.js";

import { authorized, readJSON, readUser, verifyJWT, verifySignature } from "../api/VoteVerify.ts";
import Config from "../config/Config.ts";
import Redis from "../db/Redis.ts";

import CommandHandler from "./cmd/CommandHandler.ts";
import { postDiscordplaceUsage } from "./DiscordplaceUsage.ts";
import { getLogger } from "./Logger.ts";

import type MaidBoye from "../Client.ts";

const log = getLogger("BotLists");
const minutes = (n: number): number => n * 60_000;
const hours = (n: number): number => n * 60 * 60_000;
// prod's, the listings are only for it
const BOT = "879918811791388705";

export interface Stats {
    avatarURL: string;
    commandCount: number;
    guilds: number;
    latency: number;
    name: string;
    shardCount: number;
    shards: Array<number>;
    uptime: number;
    userCount: number;
    version: string;
}

export interface StatsPoster {
    // how often, 15 minutes if not given
    every?: number;
    method?: "POST" | "PATCH";
    body(stats: Stats): object;
    token(): string | null;
    url(bot: string): string;
}

/** A vote that's been read from a list's webhook */
export interface ReadVote {
    expiresAt?: Date;
    externalID?: string | null;
    test: boolean;
    user: string;
    weight?: number;
}
export interface VoteRequest { bot: string; headers: Headers; raw: string; secret: string }
export interface VoteWebhook {
    // how long until they can vote again, if the list doesn't say
    cooldown: number;
    read(req: VoteRequest): ReadVote | Response;
    secret(): string | null;
}

export interface BotList {
    name: string;
    // the list won't let the bot's owner vote for it
    noSelfVote?: boolean;
    stats?: StatsPoster;
    // where to vote. a list with one and no webhook is shown in /vote as one we can't track
    vote?: string;
    votes?: VoteWebhook;
}

export const unauthorized = (): Response => Response.json({ error: "Unauthorized" }, { status: 401 });
export const invalid = (reason: string): Response => Response.json({ error: reason }, { status: 400 });

// the ones that just send the secret back in the authorization header
function byHeader(read: (body: Record<string, unknown>) => ReadVote | null): VoteWebhook["read"] {
    return ({ headers, raw, secret }) => {
        if (!authorized(headers, secret)) return unauthorized();
        const body = readJSON(raw);
        return (body === null ? null : read(body)) ?? invalid("Invalid user.");
    };
}

// the ones that sign the body like top.gg does, in their own header
function bySignature(header: string, read: (body: Record<string, unknown>) => ReadVote | null): VoteWebhook["read"] {
    return ({ headers, raw, secret }) => {
        const signature = headers.get(header);
        if (signature === null || !verifySignature(signature, raw, secret)) return unauthorized();
        const body = readJSON(raw);
        return (body === null ? null : read(body)) ?? invalid("Invalid user.");
    };
}

const vote = (user: string | null, rest: Omit<ReadVote, "user"> = { test: false }): ReadVote | null => (user === null ? null : { user, ...rest });
const date = (value: unknown): Date | undefined => {
    const parsed = typeof value === "string" ? new Date(value) : null;
    return parsed && !Number.isNaN(parsed.getTime()) ? parsed : undefined;
};
const field = (body: Record<string, unknown>, ...path: Array<string>): unknown => path.reduce<unknown>((value, key) => (typeof value === "object" && value !== null ? (value as Record<string, unknown>)[key] : undefined), body);
const id = (value: unknown): string | null => (typeof value === "string" ? value : (typeof value === "number" ? String(value) : null));

function readTopgg({ bot, headers, raw, secret }: VoteRequest): ReadVote | Response {
    const signature = headers.get("x-topgg-signature");
    // v1 webhooks are signed, the legacy ones send the authorization back
    if (signature !== null) {
        if (!verifySignature(signature, raw, secret)) return unauthorized();
        const body = readJSON(raw);
        if (body === null) return invalid("Invalid body.");
        const project = id(field(body, "data", "project", "platform_id"));
        if (project !== null && project !== bot) return invalid("Not a vote for this bot.");
        const user = readUser(field(body, "data", "user", "platform_id"));
        if (user === null) return invalid("Invalid user.");
        if (body.type === "webhook.test") return { test: true, user };
        if (body.type !== "vote.create") return invalid("Unknown event.");
        const weight = field(body, "data", "weight");
        return { test: false, user, externalID: id(field(body, "data", "id")), weight: typeof weight === "number" ? weight : 1, expiresAt: date(field(body, "data", "expires_at")) };
    }
    if (!authorized(headers, secret)) return unauthorized();
    const body = readJSON(raw);
    if (body === null) return invalid("Invalid body.");
    const user = readUser(body.user);
    if (user === null) return invalid("Invalid user.");
    if (id(body.bot) !== bot) return invalid("Not a vote for this bot.");
    return { test: body.type === "test", user, weight: body.isWeekend === true ? 2 : 1 };
}

// discordlist.gg doesn't document its webhooks, so this takes what others have seen: an HS256 jwt with user_id and is_test, or the secret in authorization
function readDiscordList({ headers, raw, secret }: VoteRequest): ReadVote | Response {
    let body = verifyJWT(raw, secret);
    // a jwt we can't check the signature of is fine once the header has proven who sent it
    if (body === null && authorized(headers, secret)) body = readJSON(raw) ?? readJSON(Buffer.from(raw.trim().split(".")[1] ?? "", "base64url").toString());
    if (body === null) {
        const json = readJSON(raw);
        log.warn(`Refused a discordlist.gg vote. Headers: ${[...headers.keys()].join(", ")} | Content-Type: ${headers.get("content-type") ?? "none"} | Body: ${raw.split(".").length === 3 ? "a jwt" : (json ? `json with ${Object.keys(json).join(", ")}` : `${raw.length} characters`)}`);
        return unauthorized();
    }
    return vote(readUser(body.user_id ?? body.userId ?? body.user), { test: body.is_test === true }) ?? invalid("Invalid user.");
}

// discordplace.com is a special snowflake, and I don't care to type this better
function slashCommands(): Array<object> {
    return CommandHandler.all.map(cmd => cmd.toJSON()).map(cmd => (cmd.type === ApplicationCommandTypes.CHAT_INPUT
        ? {
                name: cmd.name,
                description: cmd.description,
                options: cmd.options?.map(opt => ({
                    name: opt.name,
                    description: opt.description,
                    type: ApplicationCommandOptionTypes[opt.type],
                    required: !!opt.required,
                    choices: "choices" in opt && opt.choices ? opt.choices.map(c => ({ name: c.name, value: c.value })) : [],
                    minLength: "minLength" in opt ? opt.minLength : undefined,
                    maxLength: "maxLength" in opt ? opt.maxLength : undefined,
                    minValue: "minValue" in opt ? opt.minValue : undefined,
                    maxValue: "maxValue" in opt ? opt.maxValue : undefined,
                })) ?? [],
            }
        : { name: cmd.name }));
}

// only so the lists are typed, with what each one has kept
function defineLists<const T extends Record<string, BotList>>(lists: T): T {
    return lists;
}

// the keys are what's saved with each vote, and the end of its webhook's path (/votes/<key>). the order is the order /vote shows them in
export const BotLists = defineLists({
    topgg: {
        name: "top.gg",
        vote: `https://top.gg/bot/${BOT}/vote`,
        stats: { token: () => Config.botLists.topgg, url: bot => `https://top.gg/api/bots/${bot}/stats`, body: s => ({ server_count: s.guilds, shard_count: s.shardCount, shards: s.shards }) },
        votes: { cooldown: hours(12), secret: () => Config.votes.topgg, read: readTopgg },
    },
    discordbotlist: {
        name: "discordbotlist.com",
        vote: `https://discordbotlist.com/bots/${BOT}/upvote`,
        stats: { token: () => Config.botLists.discordBotList, url: bot => `https://discordbotlist.com/api/v1/bots/${bot}/stats`, body: s => ({ guilds: s.guilds }) },
        votes: { cooldown: hours(12), secret: () => Config.votes.discordBotList, read: byHeader(body => vote(readUser(body.id))) },
    },
    discordlist: {
        name: "discordlist.gg",
        vote: `https://discordlist.gg/bot/${BOT}/vote`,
        stats: { token: () => Config.botLists.discordList, url: bot => `https://api.discordlist.gg/v0/bots/${bot}/guilds`, body: s => ({ count: s.guilds }) },
        votes: { cooldown: hours(12), secret: () => Config.votes.discordList, read: readDiscordList },
    },
    discoverfluxpointdev: {
        name: "discover.fluxpoint.dev",
        noSelfVote: true,
        vote: `https://discover.fluxpoint.dev/bot/${BOT}`,
        stats: { token: () => Config.botLists.discoverFluxpointDev, url: bot => `https://discover.fluxpoint.dev/api/bot/${bot}/stats`, body: s => ({ servers: s.guilds, shards: s.shardCount }) },
        votes: { cooldown: hours(12), secret: () => Config.votes.discoverFluxpointDev, read: byHeader(body => vote(readUser(field(body, "user", "id")))) },
    },
    discordplace: {
        name: "discord.place",
        vote: `https://discord.place/bots/${BOT}`,
        // they revoke the key if it's posted more often than this
        stats: { every: hours(6), token: () => Config.botLists.discordPlace, method: "PATCH", url: bot => `https://api.discord.place/bots/${bot}/stats`, body: s => ({ command_count: s.commandCount, server_count: s.guilds }) },
        votes: { cooldown: hours(24), secret: () => Config.votes.discordPlace, read: byHeader(body => vote(readUser(body.user), { test: body.test === true })) },
    },
    bumpedgg: {
        name: "bumped.gg",
        vote: `https://bumped.gg/bot/${BOT}`,
        stats: { token: () => Config.botLists.bumpedGG, url: bot => `https://bumped.gg/api/v1/bots/${bot}/stats`, body: s => ({ serverCount: s.guilds, shardCount: s.shardCount }) },
        votes: {
            cooldown: hours(12),
            secret: () => Config.votes.bumpedGG,
            read: bySignature("x-bumped-signature", (body) => {
                const weight = field(body, "data", "weight");
                return vote(readUser(field(body, "data", "user", "id")), { test: body.type === "webhook.test", expiresAt: date(field(body, "data", "expires_at")), weight: typeof weight === "number" ? weight : 1, externalID: id(field(body, "data", "id")) });
            }),
        },
    },
    discordplacecom: {
        name: "discordplace.com",
        noSelfVote: true,
        vote: `https://discordplace.com/bots/${BOT}`,
        // the sync has the stats too, and they want it every 5 minutes
        stats: {
            token: () => Config.botLists.discordplaceCom,
            every: minutes(5),
            url: () => "https://discordplace.com/api/v1/bot/sync",
            body: s => ({ name: s.name, avatarUrl: s.avatarURL, slashCommands: slashCommands(), prefixCommands: [], guildCount: s.guilds, userCount: s.userCount, latency: s.latency, shardCount: s.shardCount, uptime: s.uptime, version: s.version }),
        },
        votes: { cooldown: hours(12), secret: () => Config.votes.discordplaceCom, read: bySignature("x-discordplace-signature", body => vote(readUser(body.userId), { test: false, expiresAt: date(body.nextVoteAt), externalID: id(body.id) })) },
    },
    // these don't tell us when someone votes, so there's nothing to reward or count
    discordbotsnet: {
        name: "discordbots.net",
        vote: "https://discordbots.net/bot/4148-maid-boye",
    },
    discordextremelist: {
        name: "discordextremelist.xyz",
        vote: `https://discordextremelist.xyz/en-US/bots/${BOT}`,
        stats: { token: () => Config.botLists.discordextremelistXyz, url: bot => `https://discordextremelist.xyz/v2/bot/${bot}/stats`, body: s => ({ guildCount: s.guilds, shardCount: s.shardCount }) },
    },
    // no voting
    discordbotsgg: {
        name: "discord.bots.gg",
        stats: { token: () => Config.botLists.discordBotsGG, url: bot => `https://discord.bots.gg/api/v1/bots/${bot}/stats`, body: s => ({ guildCount: s.guilds, shardCount: s.shardCount }) },
    },
});
type Lists = typeof BotLists;

/** The lists that tell us about votes */
export type VoteList = { [K in keyof Lists]: Lists[K] extends { votes: VoteWebhook } ? K : never }[keyof Lists];
export const VoteLists = Object.entries(BotLists).filter((entry): entry is [VoteList, Lists[VoteList]] => "votes" in entry[1]).map(([key, list]) => ({ key, ...list }));
/** The ones that can be voted on, but don't tell us */
export const UntrackedVoteLists = Object.values(BotLists as Record<string, BotList>).filter((list): list is BotList & { vote: string } => list.vote !== undefined && list.votes === undefined);
export const isVoteList = (key: string): key is VoteList => VoteLists.some(list => list.key === key);

export function getStats(client: MaidBoye): Stats {
    return {
        commandCount: CommandHandler.all.length,
        guilds: client.guilds.size,
        shardCount: client.shards.size,
        shards: client.shards.map(shard => client.guilds.filter(guild => guild.shard.id === shard.id).length),
        latency: Math.floor(client.shards.reduce((a, b) => a + b.latency, 0) / client.shards.size),
        // errors with decimals
        uptime: Math.floor(process.uptime()),
        version: `${Config.version}-${Config.gitCommit}`,
        userCount: client.guilds.reduce((a, b) => a + b.memberCount, 0),
        name: client.user.username,
        avatarURL: client.user.avatarURL("png"),
    };
}

export async function postStats(client: MaidBoye, list: BotList & { stats: StatsPoster }): Promise<void> {
    const token = list.stats.token();
    if (token === null) return;
    const res = await fetch(list.stats.url(client.user.id), {
        method: list.stats.method ?? "POST",
        headers: { "Authorization": token, "Content-Type": "application/json", "User-Agent": Config.userAgent },
        body: JSON.stringify(list.stats.body(getStats(client))),
        signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`request returned ${res.status} ${res.statusText}`);
}

/** Ms until the task can run again. 0 means it's been claimed, and should run now */
export async function claimRun(name: string, every: number): Promise<number> {
    const key = `botlists:last:${name}`;
    if (await Redis.set(key, String(Date.now()), "PX", String(every), "NX") !== null) return 0;
    const left = await Redis.pttl(key);
    // missing or no expiry, try again soon
    return left > 0 ? left : 1000;
}

// the last run is kept in redis, so restarts don't post again before it's due
function schedule(name: string, label: string, every: number, task: () => Promise<void>): void {
    const run = async (): Promise<void> => {
        let wait = every;
        try {
            wait = await claimRun(name, every);
            if (wait === 0) {
                wait = every;
                await task();
            }
        } catch (err) {
            log.warn(`Failed to ${label}:`, err);
        }
        setTimeout(() => void run(), wait);
    };
    void run();
}

let started = false;
export function startBotLists(client: MaidBoye): void {
    if (started || Config.development) return;
    started = true;
    for (const [key, list] of Object.entries(BotLists as Record<string, BotList>)) {
        if (list.stats === undefined || list.stats.token() === null) continue;
        const withStats = list as BotList & { stats: StatsPoster };
        schedule(`${key}:stats`, `post stats to ${list.name}`, list.stats.every ?? minutes(15), async () => {
            await postStats(client, withStats);
            log.debug(`Posted stats to ${list.name}`);
        });
    }
    schedule("discordplacecom:usage", "post usage to discordplace.com", minutes(15), () => postDiscordplaceUsage(client));
}
