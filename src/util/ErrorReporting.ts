import * as Sentry from "@sentry/bun";

import Config from "../config/Config.ts";

import { getLogger } from "./Logger.ts";

const SENSITIVE_HEADERS = ["authorization", "cookie", "proxy-authorization"];
// we register our own process handlers, bugsink ignores sessions, and the framework ones are for frameworks we don't use
const UNUSED_INTEGRATIONS = ["OnUncaughtException", "OnUnhandledRejection", "ProcessSession", "BunServer", "Express", "Fastify", "Hapi", "Hono", "Koa", "Nitro"];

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
            ...integrations.filter(integration => !UNUSED_INTEGRATIONS.includes(integration.name)),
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
