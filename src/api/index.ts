import { Middleware, Router } from "@yiffy/bun-router";
import Debug from "@yiffy/debug";

import Config from "../config/Config.ts";
import { captureError } from "../util/ErrorReporting.ts";
import { getLogger } from "../util/Logger.ts";

import dashboard from "./routes/dashboard.tsx";
import features from "./routes/features.tsx";
import leveling from "./routes/leveling.ts";
import links from "./routes/links.tsx";
import status from "./routes/status.ts";
import votes from "./routes/votes.ts";
import welcome from "./routes/welcome.ts";

import type MaidBoye from "../Client.ts";

const log = getLogger("API");
const PoweredBy = ["Yiff", "Large Knots", "Bottomless Foxes"];

function withHeaders(res: Response): Response {
    const headers = new Headers(res.headers);
    for (const [name, value] of Object.entries({
        "Referrer-Policy": "no-referrer-when-downgrade",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Cache-Control": "no-cache",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
        "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS, HEAD",
        "X-Powered-By": PoweredBy[Math.floor(Math.random() * PoweredBy.length)]!,
    })) if (!headers.has(name)) headers.set(name, value);
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

const IGNORE_ROUTES = new Set(["/health", "/online"]);
export function createRouter(client: MaidBoye): Router {
    const router = new Router({ trailingSlash: "ignore" });
    router.useAll(Middleware.Inject((req) => {
        const path = new URL(req.url).pathname;
        if (IGNORE_ROUTES.has(path)) return;
        Debug(`api:${req.method}`, req.url);
    }));
    router.useAll(Middleware.ModifyResponse(withHeaders));
    router.useAll(Middleware.Recover({
        handler: (err, req) => {
            log.error(`Error in ${req.method} ${new URL(req.url).pathname}:`, err);
            captureError(err, "api", `${req.method} ${new URL(req.url).pathname}`);
            return new Response("Internal Server Error", { status: 500 });
        },
    }));
    for (const register of [status, dashboard, features, leveling, links, votes, welcome]) register(router, client);
    return router;
}

let server: Bun.Server<unknown> | null = null;
export function startAPI(client: MaidBoye): void {
    if (server !== null) return;
    server = Bun.serve({
        hostname: Config.api.listener,
        port: Config.api.port,
        routes: createRouter(client).toRoutes(),
        fetch: () => withHeaders(new Response("Not Found", { status: 404 })),
    });
    log.info(`Listening on ${server.url.href}`);
}

export async function stopAPI(): Promise<void> {
    await server?.stop();
    server = null;
}
