import { sendWelcome } from "../../util/Welcome.ts";
import { apiAuth } from "../Auth.ts";

import type MaidBoye from "../../Client.ts";
import type { Router } from "@yiffy/bun-router";

export default function welcome(router: Router, client: MaidBoye): void {
    router.new("/welcome/:guild/:user/:type", "PUT").use(apiAuth).handle(async (req) => {
        const { guild: guildID, user, type } = req.params;
        if (type !== "join" && type !== "leave") return Response.json({ error: "Invalid type." }, { status: 404 });
        const guild = client.guilds.get(guildID);
        if (!guild) return Response.json({ error: "Guild not found." }, { status: 404 });
        const member = await client.getMember(guild.id, req.uConfig.id);
        if (!member) return Response.json({ error: "You are not in this guild." }, { status: 403 });
        if (!member.permissions.has("ADMINISTRATOR")) return Response.json({ error: "You do not have permission to do this." }, { status: 403 });
        const target = await client.getMember(guild.id, user);
        if (!target) return Response.json({ error: "User not found." }, { status: 404 });
        const sent = await sendWelcome(client, target, type, new URL(req.url).searchParams.get("force") === "true");
        return new Response(null, { status: sent ? 201 : 204 });
    });
}
