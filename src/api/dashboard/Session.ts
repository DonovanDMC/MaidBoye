import { randomBytes, timingSafeEqual } from "node:crypto";

import { OAuthHelper, OAuthScopes, Permissions } from "oceanic.js";

import Config from "../../config/Config.ts";
import Redis from "../../db/Redis.ts";
import { getLogger } from "../../util/Logger.ts";

import type MaidBoye from "../../Client.ts";
import type { AnyPathMiddleware } from "@yiffy/bun-router";

// renamed when it started being shared with subdomains, so an old one only for api.maid.gay can't get in the way
const COOKIE = "mb_session";
const SESSION_TTL = 7 * 86_400;
const STATE_TTL = 10 * 60;
const MAX_FORM = 64 * 1024;
const log = getLogger("Dashboard");

export const redirectURI = (): string => `${Config.api.url}/dashboard/callback`;

export interface Flash { kind: "error" | "ok"; text: string }
export interface DashboardUser { id: string; name: string }
// from discord when they logged in, only used to list servers. access is checked against the bot's own view of the server
export interface DashboardGuild { icon: string | null; id: string; manage: boolean; name: string }
export interface Session { csrf: string; flash: Flash | null; guilds: Array<DashboardGuild>; id: string; user: DashboardUser }

const sessionKey = (id: string): string => `dashboard:session:${id}`;
const stateKey = (state: string): string => `dashboard:state:${state}`;
const token = (): string => randomBytes(24).toString("base64url");

function cookie(value: string, maxAge: number): string {
    const domain = Config.api.cookieDomain === null ? "" : `; Domain=${Config.api.cookieDomain}`;
    return `${COOKIE}=${value}; Path=/dashboard${domain}; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${Config.development ? "" : "; Secure"}`;
}

function readCookie(req: Request): string | null {
    for (const part of (req.headers.get("cookie") ?? "").split(";")) {
        const [name, ...rest] = part.trim().split("=");
        if (name === COOKIE) {
            const value = rest.join("=");
            return /^[\w-]{20,64}$/.test(value) ? value : null;
        }
    }
    return null;
}

export async function getSession(req: Request): Promise<Session | null> {
    const id = readCookie(req);
    if (id === null) return null;
    const raw = await Redis.get(sessionKey(id));
    return raw === null ? null : JSON.parse(raw) as Session;
}

export async function saveSession(session: Session): Promise<void> {
    await Redis.send("SET", [sessionKey(session.id), JSON.stringify(session), "KEEPTTL"]);
}

/** Shown once, on the next page they load */
export async function setFlash(session: Session, kind: Flash["kind"], text: string): Promise<void> {
    session.flash = { kind, text };
    await saveSession(session);
}

export async function takeFlash(session: Session): Promise<Flash | null> {
    const { flash } = session;
    if (flash !== null) {
        session.flash = null;
        await saveSession(session);
    }
    return flash;
}

// only paths on the dashboard, so the login can't be used to send someone elsewhere
const safeNext = (next: string | null): string => (next !== null && /^\/dashboard(?:\/[\w/-]*)?$/.test(next) ? next : "/dashboard");

export function loginRedirect(req: Request): Response {
    const url = new URL(req.url);
    return Response.redirect(`/dashboard/login?next=${encodeURIComponent(url.pathname)}`, 302);
}

export async function startLogin(req: Request): Promise<Response> {
    const state = token();
    await Redis.send("SET", [stateKey(state), safeNext(new URL(req.url).searchParams.get("next")), "EX", String(STATE_TTL)]);
    return Response.redirect(OAuthHelper.constructURL({
        clientID: Config.client.id,
        redirectURI: redirectURI(),
        responseType: "code",
        scopes: [OAuthScopes.IDENTIFY, OAuthScopes.GUILDS],
        prompt: "none",
        state,
    }), 302);
}

export async function finishLogin(req: Request, client: MaidBoye): Promise<Response> {
    const query = new URL(req.url).searchParams;
    const code = query.get("code"), state = query.get("state");
    // they pressed cancel, or came back with a stale link
    if (code === null || state === null || !/^[\w-]{1,64}$/.test(state)) return Response.redirect("/dashboard", 302);
    const next = await Redis.send("GETDEL", [stateKey(state)]) as string | null;
    if (next === null) return Response.redirect("/dashboard", 302);

    const exchange = await client.rest.oauth.exchangeCode({ clientID: Config.client.id, clientSecret: Config.client.secret, code, redirectURI: redirectURI() });
    const helper = client.rest.oauth.getHelper(`${exchange.tokenType} ${exchange.accessToken}`);
    const [user, guilds] = await Promise.all([helper.getCurrentUser(), helper.getCurrentGuilds()]);
    // the token isn't kept, everything else comes from the bot
    await helper.revokeToken({ clientID: Config.client.id, clientSecret: Config.client.secret }).catch((err: unknown) => {
        log.warn(`Failed to revoke ${user.id}'s token:`, err);
    });

    const session: Session = {
        id: token(),
        csrf: token(),
        flash: null,
        user: { id: user.id, name: user.globalName ?? user.username },
        guilds: guilds.map(guild => ({
            id: guild.id,
            name: guild.name,
            icon: guild.icon,
            manage: guild.owner || (guild.permissions.allow & (Permissions.MANAGE_GUILD | Permissions.ADMINISTRATOR)) !== 0n,
        })),
    };
    await Redis.send("SET", [sessionKey(session.id), JSON.stringify(session), "EX", String(SESSION_TTL)]);
    log.info(`${user.id} logged into the dashboard`);
    // the callback is always on the api's url, they might have started from the other
    return new Response(null, { status: 302, headers: { "Location": `${Config.api.dashboardURL}${next}`, "Set-Cookie": cookie(session.id, SESSION_TTL) } });
}

export async function logout(session: Session): Promise<Response> {
    await Redis.del(sessionKey(session.id));
    return new Response(null, { status: 303, headers: { "Location": "/dashboard", "Set-Cookie": cookie("", 0) } });
}

function sameToken(a: string, b: string): boolean {
    const left = Buffer.from(a), right = Buffer.from(b);
    return left.length === right.length && timingSafeEqual(left, right);
}

/** Needs a session, and on a POST a form with the session's csrf token */
export const dashboardAuth: AnyPathMiddleware<{ form: URLSearchParams | null; session: Session }> = async (req, server, next) => {
    const session = await getSession(req);
    if (session === null) return req.method === "GET" ? loginRedirect(req) : new Response("Unauthorized", { status: 401 });
    let form: URLSearchParams | null = null;
    if (req.method === "POST") {
        // the forms are all small and urlencoded, nothing else is read
        if (!req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded") || Number(req.headers.get("content-length") ?? MAX_FORM + 1) > MAX_FORM) return new Response("Invalid form", { status: 400 });
        const body = await req.text();
        if (body.length > MAX_FORM) return new Response("Invalid form", { status: 413 });
        form = new URLSearchParams(body);
        const csrf = form.get("_csrf");
        if (csrf === null || !sameToken(csrf, session.csrf)) return new Response("Invalid form, go back and reload the page", { status: 403 });
    }
    return next(Object.assign(req, { session, form }), server);
};
