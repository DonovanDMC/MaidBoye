import Config from "../../config/Config.ts";
import { type Command, multi } from "../../db/Redis.ts";
import { discordInviteURL, Links } from "../../util/Constants.ts";
import { getLogger } from "../../util/Logger.ts";
import { InviteDonePage } from "../Pages.tsx";

import type MaidBoye from "../../Client.ts";
import type { Router } from "@yiffy/bun-router";

// base64 of {"d":<time>,"s":"bot"}, for invites that don't say where they came from
const DEFAULT_STATE = "eyJkIjoxNjc2ODEzNTMxNjA5LCJzIjoiYm90In0";

const Redirects: Record<string, string> = {
    support: Links.discord,
    privacy: Links.privacyPolicy,
    dev: Links.dev,
    twitter: Links.twitter,
    donation: Links.donation,
    kofi: Links.donation,
};

// lists that cut the state off before the source, known by the time in the state since each list's is different
const CutOff: Record<string, string> = {
    // its links are cut at 255 characters
    1796774440342: "discordbots.net",
};

export function inviteSource(state: string): string | null {
    const text = Buffer.from(state, "base64").toString();
    try {
        const { s } = JSON.parse(text) as { s?: unknown };
        return typeof s === "string" && /^[\w.-]{1,50}$/.test(s) ? s : null;
    } catch {
        const time = /^\{"d":(\d+)/.exec(text)?.[1];
        return time === undefined ? null : CutOff[time] ?? null;
    }
}

export default function links(router: Router, client: MaidBoye): void {
    router.new("/links/invite/done", "GET").handle(async (req) => {
        const query = new URL(req.url).searchParams;
        const code = query.get("code"), guild = query.get("guild_id");
        if (!code) return new Response("Invalid Code", { status: 400 });
        if (!guild || !/^\d{15,21}$/.test(guild)) return new Response("Invalid Guild ID", { status: 400 });
        let user: string | null = null;
        try {
            const exchange = await client.rest.oauth.exchangeCode({ clientID: Config.client.id, clientSecret: Config.client.secret, code, redirectURI: Links.inviteRedirectURI });
            user = (await client.rest.oauth.getHelper(`${exchange.tokenType} ${exchange.accessToken}`).getCurrentUser()).id;
        } catch (err) {
            getLogger("Invites").warn("Failed to get who invited us:", err);
        }
        const state = query.get("state") ?? "", source = inviteSource(state);
        // some lists cut the state off, so keep what came in to see where it's from
        if (source === null) getLogger("Invites").warn(`Couldn't read the invite state for ${guild}: ${state.slice(0, 100)}`);
        await multi([
            ["INCR", "invites"],
            ["SETEX", `invites:${guild}`, 15, JSON.stringify({ user, source, state: source === null ? state.slice(0, 100) : null, permissions: query.get("permissions") })],
            ...(source === null ? [] : [["INCR", `invites:bySource:${source}`] as Command]),
        ]);
        return new Response(await (<InviteDonePage />), { headers: { "Content-Type": "text/html; charset=utf-8" } });
    });

    router.new("/links/:link", "GET").handle((req) => {
        if (req.params.link === "invite") {
            const query = new URL(req.url).searchParams;
            return Response.redirect(discordInviteURL(Config.client.id, query.get("state") ?? DEFAULT_STATE, query.get("guild") ?? undefined), 302);
        }
        const target = Redirects[req.params.link];
        return target === undefined ? new Response("Invalid Link", { status: 404 }) : Response.redirect(target, 302);
    });
}
