import { VoteLists } from "../../util/BotLists.ts";
import { recordVote } from "../../util/Votes.ts";

import type MaidBoye from "../../Client.ts";
import type { Router } from "@yiffy/bun-router";

// one for each list that tells us about votes, see BotLists.ts
export default function votes(router: Router, client: MaidBoye): void {
    for (const list of VoteLists) {
        router.new(`/votes/${list.key}`, "POST").handle(async (req) => {
            const secret = list.votes.secret();
            if (secret === null) return Response.json({ error: "Not Found" }, { status: 404 });
            const result = list.votes.read({ bot: client.user.id, headers: req.headers, raw: await req.text(), secret });
            if (result instanceof Response) return result;
            await recordVote(client, { ...result, list: list.key });
            return new Response(null, { status: 204 });
        });
    }
}
