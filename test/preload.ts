// bun loads .env for tests too. none of it is wanted here, it has real keys and webhooks
for (const key of Object.keys(process.env)) if (key.startsWith("MAIDBOYE_") && !key.startsWith("MAIDBOYE_TEST_")) Reflect.deleteProperty(process.env, key);

const defaults: Record<string, string> = {
    NODE_ENV: "test",
    // MTAw is 100, the client id comes from it
    MAIDBOYE_CLIENT_TOKEN: "MTAw.token",
    MAIDBOYE_CLIENT_SECRET: "secret",
    MAIDBOYE_ENCRYPTION_KEY: "test-key",
    MAIDBOYE_ENCRYPTION_SALT: "test-salt",
    MAIDBOYE_DEBUG_LOGGING: "false",
    MAIDBOYE_PREMIUM_USER_SKU: "900000000000000001",
    MAIDBOYE_PREMIUM_COIN_BOOSTER_SKU: "900000000000000003",
    MAIDBOYE_PREMIUM_XP_BOOSTER_SKU: "900000000000000004",
};
for (const [key, value] of Object.entries(defaults)) process.env[key] = value;

if (process.env.MAIDBOYE_TEST_DATABASE_URL && process.env.MAIDBOYE_TEST_REDIS_URL) {
    process.env.MAIDBOYE_DATABASE_URL = process.env.MAIDBOYE_TEST_DATABASE_URL;
    process.env.MAIDBOYE_REDIS_URL = process.env.MAIDBOYE_TEST_REDIS_URL;
} else {
    delete process.env.MAIDBOYE_TEST_DATABASE_URL;
    process.env.MAIDBOYE_DATABASE_URL = "postgres://nobody@127.0.0.1:1/none";
    process.env.MAIDBOYE_REDIS_URL = "redis://127.0.0.1:1/0";
}
