import { getLeaderboard, type LeaderboardEntry } from "../../util/Leveling.ts";
import { apiAuth } from "../Auth.ts";

import type MaidBoye from "../../Client.ts";
import type UserConfig from "../../db/Models/UserConfig.ts";
import type { Router } from "@yiffy/bun-router";

function paginate(url: string, values: Array<LeaderboardEntry>): Array<LeaderboardEntry> {
    const query = new URL(url).searchParams;
    const number = (name: string, fallback: number): number => {
        const value = Math.floor(Number(query.get(name) ?? fallback));
        return Number.isFinite(value) ? value : fallback;
    };
    const limit = Math.min(Math.max(number("limit", 1000), 1), 2500);
    const page = Math.min(Math.max(number("page", 1), 1), Math.max(Math.ceil(values.length / limit), 1));
    return values.slice((page - 1) * limit, page * limit);
}

async function checkGuild(client: MaidBoye, guild: string, uConfig: UserConfig): Promise<Response | null> {
    if (!client.guilds.has(guild)) return Response.json({ error: "Guild not found." }, { status: 404 });
    if (await client.getMember(guild, uConfig.id) === null) return Response.json({ error: "You are not in this guild." }, { status: 403 });
    return null;
}

export default function leveling(router: Router, client: MaidBoye): void {
    router.new("/leveling", "GET").use(apiAuth).handle(async (req) => {
        const { values, total } = await getLeaderboard(null, -1);
        return Response.json({ values: paginate(req.url, values), total });
    });

    router.new("/leveling/users/:user", "GET").use(apiAuth).handle(async req => Response.json(await getLeaderboard(null, -1, req.params.user)));

    router.new("/leveling/guilds/:guild", "GET").use(apiAuth).handle(async (req) => {
        const error = await checkGuild(client, req.params.guild, req.uConfig);
        if (error) return error;
        const { values, total } = await getLeaderboard(req.params.guild, -1);
        return Response.json({ values: paginate(req.url, values), total });
    });

    router.new("/leveling/guilds/:guild/users/:user", "GET").use(apiAuth).handle(async (req) => {
        const error = await checkGuild(client, req.params.guild, req.uConfig);
        return error ?? Response.json(await getLeaderboard(req.params.guild, -1, req.params.user));
    });
}
