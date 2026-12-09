import { createHmac, timingSafeEqual } from "node:crypto";

import Config from "../../config/Config.ts";
import { getLogger } from "../../util/Logger.ts";
import { type IncomingVote, recordVote } from "../../util/Votes.ts";
import { safeEqual, verifyJWT, verifyTopggSignature } from "../VoteVerify.ts";

import type MaidBoye from "../../Client.ts";
import type { Router } from "@yiffy/bun-router";

const log = getLogger("Votes");
const ID = /^\d{15,21}$/;

const unauthorized = (): Response => Response.json({ error: "Unauthorized" }, { status: 401 });
const invalid = (reason: string): Response => Response.json({ error: reason }, { status: 400 });

function parse(raw: string): Record<string, unknown> | null {
    try {
        const data = JSON.parse(raw) as unknown;
        return typeof data === "object" && data !== null && !Array.isArray(data) ? data as Record<string, unknown> : null;
    } catch {
        return null;
    }
}

const str = (value: unknown): string | null => (typeof value === "string" ? value : (typeof value === "number" ? String(value) : null));
const date = (value: unknown): Date | undefined => {
    const parsed = typeof value === "string" ? new Date(value) : null;
    return parsed && !Number.isNaN(parsed.getTime()) ? parsed : undefined;
};

export function readTopgg(headers: Headers, raw: string, secret: string, botID: string): IncomingVote | Response {
    const signature = headers.get("x-topgg-signature");
    const body = parse(raw);
    if (signature !== null) {
        if (!verifyTopggSignature(signature, raw, secret)) return unauthorized();
        if (body === null) return invalid("Invalid body.");
        const data = (body.data ?? {}) as { created_at?: unknown; expires_at?: unknown; id?: unknown; project?: { platform_id?: unknown }; user?: { platform_id?: unknown }; weight?: unknown };
        if (data.project?.platform_id !== undefined && str(data.project.platform_id) !== botID) return invalid("Not a vote for this bot.");
        const user = str(data.user?.platform_id);
        if (user === null || !ID.test(user)) return invalid("Invalid user.");
        if (body.type === "webhook.test") return { list: "topgg", test: true, user };
        if (body.type !== "vote.create") return invalid("Unknown event.");
        return { list: "topgg", test: false, user, externalID: str(data.id), weight: typeof data.weight === "number" ? data.weight : 1, expiresAt: date(data.expires_at) };
    }
    if (!safeEqual(headers.get("authorization") ?? "", secret)) return unauthorized();
    if (body === null) return invalid("Invalid body.");
    const user = str(body.user);
    if (user === null || !ID.test(user)) return invalid("Invalid user.");
    if (str(body.bot) !== botID) return invalid("Not a vote for this bot.");
    return { list: "topgg", test: body.type === "test", user, weight: body.isWeekend === true ? 2 : 1 };
}

export function readDiscordBotList(headers: Headers, raw: string, secret: string): IncomingVote | Response {
    if (!safeEqual(headers.get("authorization") ?? "", secret)) return unauthorized();
    const body = parse(raw);
    const user = str(body?.id);
    if (user === null || !ID.test(user)) return invalid("Invalid user.");
    return { list: "discordbotlist", test: false, user };
}

// discordlist.gg doesn't document its webhooks, so this takes what others have seen: an HS256 jwt with user_id and is_test, or the secret in authorization
export function readDiscordList(headers: Headers, raw: string, secret: string): IncomingVote | Response {
    let body = verifyJWT(raw, secret);
    if (body === null && safeEqual(headers.get("authorization") ?? "", secret)) body = parse(raw) ?? verifyUnsigned(raw);
    if (body === null) {
        log.warn(`Refused a discordlist.gg vote. Headers: ${[...headers.keys()].join(", ")} | Content-Type: ${headers.get("content-type") ?? "none"} | Body: ${raw.split(".").length === 3 ? "a jwt" : (parse(raw) ? `json with ${Object.keys(parse(raw)!).join(", ")}` : `${raw.length} characters`)}`);
        return unauthorized();
    }
    const user = str(body.user_id ?? body.userId ?? body.user);
    if (user === null || !ID.test(user)) return invalid("Invalid user.");
    return { list: "discordlist", test: body.is_test === true, user };
}

export function readDiscoverFluxpointDev(headers: Headers, raw: string, secret: string): IncomingVote | Response {
    if (!safeEqual(headers.get("authorization") ?? "", secret)) return unauthorized();
    const body = parse(raw) as { user: { id: string } } | null;
    const user = str(body?.user.id);
    if (user === null || !ID.test(user)) return invalid("Invalid user.");
    return { list: "discoverfluxpointdev", test: false, user };
}

export function readDiscordPlace(headers: Headers, raw: string, secret: string): IncomingVote | Response {
    if (!safeEqual(headers.get("authorization") ?? "", secret)) return unauthorized();
    const body = parse(raw) as { test: boolean; user: string } | null;
    const user = str(body?.user);
    if (user === null || !ID.test(user)) return invalid("Invalid user.");
    return { list: "discordplace", test: body?.test === true, user };
}

export function readBumpedGG(headers: Headers, raw: string, secret: string): IncomingVote | Response {
    const sig = headers.get("x-bumped-signature");
    if (!sig) return unauthorized();
    const parts = Object.fromEntries(sig.split(",").map(p => p.split("=", 2))) as { t: string; v1: string };
    const t = Number(parts.t);
    // within 5 minutes
    if (!t || Math.abs(Date.now() / 1000 - t) > 300) return unauthorized();
    const expected = createHmac("sha256", secret).update(`${parts.t}.${raw}`).digest();
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    const given = Buffer.from(parts.v1 ?? "", "hex");
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) return unauthorized();
    const body = parse(raw) as { data: { expires_at: string; id: string; user: { id: string }; weight: number }; type: string } | null;
    const user = str(body?.data.user.id);
    if (!body || user === null || !ID.test(user)) return invalid("Invalid user.");
    return { list: "bumpedgg", test: body.type === "webhook.test", user, expiresAt: new Date(body.data.expires_at), weight: body.data.weight, externalID: body.data.id };
}

export function readDiscordplaceCom(headers: Headers, raw: string, secret: string): IncomingVote | Response {
    const sig = headers.get("x-discordplace-signature");
    if (!sig) return unauthorized();
    const parts = Object.fromEntries(sig.split(",").map(p => p.split("=", 2))) as { t: string; v1: string };
    const t = Number(parts.t);
    // within 5 minutes
    if (!t || Math.abs(Date.now() / 1000 - t) > 300) return unauthorized();
    const expected = createHmac("sha256", secret).update(`${parts.t}.${raw}`).digest();
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    const given = Buffer.from(parts.v1 ?? "", "hex");
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) return unauthorized();
    const body = parse(raw) as { id: string; nextVoteAt: string; userId: string } | null;
    const user = str(body?.userId);
    if (!body || user === null || !ID.test(user)) return invalid("Invalid user.");
    return { list: "discordplacecom", test: false, user, expiresAt: new Date(body.nextVoteAt), externalID: body.id };
}

// a jwt whose signature we can't check, only used once the authorization header has proven who sent it
function verifyUnsigned(raw: string): Record<string, unknown> | null {
    const payload = raw.trim().split(".")[1];
    return payload === undefined ? null : parse(Buffer.from(payload, "base64url").toString());
}

export default function votes(router: Router, client: MaidBoye): void {
    const route = (path: string, read: (headers: Headers, raw: string, secret: string) => IncomingVote | Response, secret: () => string | null): void => {
        router.new(path, "POST").handle(async (req) => {
            const key = secret();
            if (key === null) return Response.json({ error: "Not Found" }, { status: 404 });
            const result = read(req.headers, await req.text(), key);
            if (result instanceof Response) return result;
            await recordVote(client, result);
            return new Response(null, { status: 204 });
        });
    };
    route("/votes/topgg", (headers, raw, secret) => readTopgg(headers, raw, secret, client.user.id), () => Config.votes.topgg);
    route("/votes/discordbotlist", readDiscordBotList, () => Config.votes.discordBotList);
    route("/votes/discordlist", readDiscordList, () => Config.votes.discordList);
    route("/votes/discoverfluxpointdev", readDiscoverFluxpointDev, () => Config.votes.discoverFluxpointDev);
    route("/votes/discordplace", readDiscordPlace, () => Config.votes.discordPlace);
    route("/votes/bumpedgg", readBumpedGG, () => Config.votes.bumpedGG);
    route("/votes/discordplacecom", readDiscordplaceCom, () => Config.votes.discordplaceCom);
}
