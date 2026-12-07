import { SessionID } from "../../util/Stats.ts";

import type MaidBoye from "../../Client.ts";
import type { Router } from "@yiffy/bun-router";

export default function status(router: Router, client: MaidBoye): void {
    router.new("/health", "GET").handle(() => {
        const ready = client.ready;
        return Response.json({ ready }, { status: ready ? 200 : 503 });
    });
    router.new("/online", "GET").handle(() => Response.json({ success: true, uptime: process.uptime() }));
    router.new("/session", "GET").handle(() => Response.json({ id: SessionID }));
}
