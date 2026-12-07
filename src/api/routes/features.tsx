import { GuildFeatureDescriptions } from "../../util/FeatureDescriptions.ts";
import { FeaturePage } from "../Pages.tsx";

import type { Router } from "@yiffy/bun-router";

export default function features(router: Router): void {
    router.new("/features/:name", "GET").handle(async (req) => {
        const description = GuildFeatureDescriptions[req.params.name];
        const html = await (<FeaturePage name={req.params.name} description={description === undefined ? null : Bun.markdown.html(description)} />);
        return new Response(html, { status: description === undefined ? 404 : 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
    });
}
