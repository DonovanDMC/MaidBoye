import { findText } from "../../i18n/index.ts";
import { FeaturePage } from "../Pages.tsx";

import type { Router } from "@yiffy/bun-router";

export default function features(router: Router): void {
    router.new("/features/:name", "GET").handle(async (req) => {
        const description = /^[A-Z0-9_]+$/.test(req.params.name) ? findText(`names.featureDescriptions.${req.params.name}`) : undefined;
        const html = await (<FeaturePage name={req.params.name} description={description === undefined ? null : Bun.markdown.html(description)} />);
        return new Response(html, { status: description === undefined ? 404 : 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
    });
}
