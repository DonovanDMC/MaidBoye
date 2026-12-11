import ConfigBuilder from "@yiffy/config";

import pkg from "../../package.json" with { type: "json" };

export interface Webhook {
    id: string;
    token: string;
}

const WEBHOOK_URL = /^https:\/\/(?:(?:canary|ptb)\.)?discord(?:app)?\.com\/api(?:\/v\d+)?\/webhooks\/(\d+)\/([\w-]+)\/?$/;

function webhook(value: string): Webhook {
    const [, id, token] = WEBHOOK_URL.exec(value.trim()) ?? [];
    if (id === undefined || token === undefined) throw new Error(`not a webhook url: ${value}`);
    return { id, token };
}

const rootDir = new URL("../../", import.meta.url).pathname.slice(0, -1);

const Config = new ConfigBuilder("MAIDBOYE")
    .config("development", { type: "boolean", default: () => process.env.NODE_ENV !== "production" })
    .config("debugLogging", { type: "boolean", default: c => c.development })
    .config("dataDir", { default: `${rootDir}/data/bot` })
    .config("logsDir", { default: c => `${c.dataDir}/logs` })

    .subconfig("client", client => client
        .config("token", { required: true })
        // the start of a bot token is its id in base64, so it can never be for a different bot than the token
        .config("id", { env: false, default: c => Buffer.from(c.token.split(".")[0] ?? "", "base64").toString() })
        .config("secret", { required: true }))
    .config("developers", { type: "array", default: ["242843345402069002"] })
    .config("developmentGuild", { default: "329498711338123268" })
    .config("useGuildCommands", { type: "boolean", default: c => c.development })

    .config("databaseURL", { default: c => `postgres://maidboye@${c.development ? "postgres.maidboye.containers.local" : "postgres"}:5432/maidboye` })
    .config("redisURL", { default: c => `redis://${c.development ? "redis.maidboye.containers.local" : "redis"}:6379/0` })

    .subconfig("api", api => api
        .config("listener", { default: "127.0.0.1" })
        .config("port", { type: "integer", default: 8080 })
        .config("url", { default: (api, root) => root.development ? `http://localhost:${api.port}` : "https://api.maid.gay" })
        // where people are sent after logging in to the dashboard
        .config("dashboardURL", { default: (api, root) => root.development ? api.url : "https://maid.gay" })
        // the dashboard's session is sent to this and every subdomain of it, so it works on both of the above
        .config("cookieDomain", { default: (_api, root) => root.development ? null : "maid.gay" }))

    // the llama.cpp server mentions are answered with, the stack's llm service. replies fall back to fixed ones when it can't be reached
    .subconfig("chat", chat => chat
        .config("url", { default: "http://llm:8080" })
        .config("timeout", { type: "integer", default: 20_000 }))

    // stored data is encrypted with these, so they can never change
    .subconfig("encryption", encryption => encryption
        .config("key", { required: true })
        .config("salt", { required: true }))

    .config("bugsinkDSN", { default: null })

    .subconfig("webhooks", webhooks => webhooks
        .config("error", { revive: webhook, default: null })
        .config("status", { revive: webhook, default: null })
        .config("guilds", { revive: webhook, default: null })
        .config("votes", { revive: webhook, default: null })
        // flagged chat replies
        .config("chat", { revive: webhook, default: null }))

    // discord store skus, each part of premium is off until its sku is set
    .subconfig("premium", premium => premium
        .config("userSKU", { default: null })
        .config("coinBoosterSKU", { default: null })
        .config("xpBoosterSKU", { default: null }))

    .subconfig("votes", votes => votes
        .config("topgg", { default: null })
        .config("discordBotList", { default: null })
        .config("discordList", { default: null })
        .config("discoverFluxpointDev", { default: null })
        .config("discordPlace", { default: null })
        .config("bumpedGG", { default: null })
        .config("discordplaceCom", { default: null }))

    .config("yiffyAPIKey", { default: null })
    .config("cheweyAPIKey", { default: null })
    .config("imgenAPIKey", { default: null })
    .config("saucenaoAPIKey", { default: null })
    .config("fluxpointAPIKey", { default: null })
    .subconfig("e621", e621 => e621
        .config("user", { default: null })
        .config("apiKey", { default: null }))
    .subconfig("femboyFans", femboyFans => femboyFans
        .config("user", { default: null })
        .config("apiKey", { default: null }))
    .config("rateLimiterURL", { default: null })
    .config("proxyAuth", { default: null })
    .config("tempAuth", { default: null })
    .subconfig("furrybot", furrybot => furrybot
        .config("token", { default: null })
        .config("betaToken", { default: null }))

    .subconfig("botLists", lists => lists
        .config("topgg", { default: null })
        .config("discordBotList", { default: null })
        .config("discordList", { default: null })
        .config("discordBotsGG", { default: null })
        .config("discoverFluxpointDev", { default: null })
        .config("discordextremelistXyz", { default: null })
        .config("discordPlace", { default: null })
        .config("bumpedGG", { default: null })
        .config("discordplaceCom", { default: null }))

    .config("userAgent", { env: false, default: `MaidBoye/${pkg.version} (https://github.com/DonovanDMC/MaidBoye)` })
    .config("version", { env: false, default: pkg.version })
    .config("gitCommit", { env: false, default: () => process.env.GIT_COMMIT ?? "unknown" });

export default Config;
