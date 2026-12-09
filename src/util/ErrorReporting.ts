import * as Sentry from "@sentry/bun";

import Config from "../config/Config.ts";

import { getLogger } from "./Logger.ts";

const SENSITIVE_HEADERS = ["authorization", "cookie", "proxy-authorization"];
// only the general ones. the rest are for libraries we don't use (express, pg, openai..), and on bun they need a preload or bundler plugin, without one they only warn at startup.
// left out on purpose: our own process handlers replace OnUncaughtException and OnUnhandledRejection, and bugsink ignores sessions, so BunServer is added back without them
const KEPT_INTEGRATIONS = new Set(["EventFilters", "FunctionToString", "LinkedErrors", "Dedupe", "RequestData", "NodeSystemError", "Console", "Http", "Fetch", "ContextLines", "Context", "Modules", "BunHttpServer"]);

export function startErrorReporting(): void {
    if (Config.bugsinkDSN === null) return;
    Sentry.init({
        dsn: Config.bugsinkDSN,
        environment: Config.development ? "development" : "production",
        release: `maidboye@${Config.version}`,
        tracesSampleRate: 0,
        // otherwise every outgoing request gets sentry-trace and baggage headers
        tracePropagationTargets: [],
        integrations: integrations => [
            ...integrations.filter(integration => KEPT_INTEGRATIONS.has(integration.name)),
            Sentry.bunServerIntegration({ sessions: false }),
        ],
        beforeSend(event) {
            if (event.request?.headers) event.request.headers = Object.fromEntries(Object.entries(event.request.headers).filter(([name]) => !SENSITIVE_HEADERS.includes(name.toLowerCase())));
            return event;
        },
    });
    getLogger("ErrorReporting").info("Initialized");
}

export function captureError(error: unknown, type: string, context?: string): string | null {
    if (Config.bugsinkDSN === null) return null;
    return Sentry.captureException(error, {
        tags: { type },
        extra: context === undefined ? undefined : { context },
    });
}

/** A link that opens the event's issue in bugsink. The dsn is https://key@host/project, and bugsink only takes the id with dashes */
export function bugsinkLink(id: string, dsn = Config.bugsinkDSN): string | null {
    if (dsn === null || !/^[\da-f]{32}$/i.test(id)) return null;
    const url = URL.parse(dsn);
    if (url === null) return null;
    const base = url.pathname.replace(/\/[^/]*\/?$/, "");
    const uuid = `${id.slice(0, 8)}-${id.slice(8, 12)}-${id.slice(12, 16)}-${id.slice(16, 20)}-${id.slice(20)}`;
    return `${url.protocol}//${url.host}${base}/issues/event/${uuid}/`;
}
