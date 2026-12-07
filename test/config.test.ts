import { afterAll, expect, test } from "bun:test";

import Config from "../src/config/Config.ts";

const env = {
    MAIDBOYE_CLIENT_TOKEN: "MTAw.token",
    MAIDBOYE_CLIENT_SECRET: "secret",
    MAIDBOYE_ENCRYPTION_KEY: "key",
    MAIDBOYE_ENCRYPTION_SALT: "salt",
};

const original = { ...process.env };
afterAll(() => {
    for (const key of Object.keys(process.env)) {
        if (key.startsWith("MAIDBOYE_")) Reflect.deleteProperty(process.env, key);
    }
    Object.assign(process.env, original);
});

function configWith(extra: Record<string, string>): typeof Config {
    for (const key of Object.keys(process.env)) {
        if (key.startsWith("MAIDBOYE_")) Reflect.deleteProperty(process.env, key);
    }
    Object.assign(process.env, env, extra);
    return Config;
}

test("the client id comes from the token, not the environment", () => {
    // the start of maid boye's real token, which is public anyway
    const config = configWith({ MAIDBOYE_CLIENT_TOKEN: "ODc5OTE4ODExNzkxMzg4NzA1.x.y", MAIDBOYE_CLIENT_ID: "1" });
    expect(config.client.id).toBe("879918811791388705");
});

test("webhooks are read from their urls", () => {
    const config = configWith({
        MAIDBOYE_WEBHOOKS_ERROR: "https://discord.com/api/webhooks/123/abc-DEF_1",
        MAIDBOYE_WEBHOOKS_STATUS: "https://canary.discord.com/api/v10/webhooks/456/token/",
    });
    expect(config.webhooks.error).toEqual({ id: "123", token: "abc-DEF_1" });
    expect(config.webhooks.status).toEqual({ id: "456", token: "token" });
    expect(config.webhooks.guilds).toBeNull();
});

test("bad webhook urls are reported", () => {
    const config = configWith({ MAIDBOYE_WEBHOOKS_ERROR: "https://example.com/hook" });
    expect(() => config.webhooks.error).toThrow("MAIDBOYE_WEBHOOKS_ERROR: not a webhook url: https://example.com/hook");
});

test("production defaults", () => {
    const config = configWith({ MAIDBOYE_DEVELOPMENT: "false" });
    expect(config.api.url).toBe("https://api.maid.gay");
    expect(config.databaseURL).toBe("postgres://maidboye@postgres:5432/maidboye");
    expect(config.useGuildCommands).toBe(false);
});

test("development defaults", () => {
    const config = configWith({ MAIDBOYE_DEVELOPMENT: "true", MAIDBOYE_API_PORT: "9000" });
    expect(config.api.url).toBe("http://localhost:9000");
    expect(config.databaseURL).toBe("postgres://maidboye@postgres.maidboye.containers.local:5432/maidboye");
    expect(config.useGuildCommands).toBe(true);
});
