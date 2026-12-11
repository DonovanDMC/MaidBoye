-- migrate:up
-- purchases from discord's store, kept in step with its entitlement events. see util/Premium.ts
CREATE TABLE public.entitlements (
    "id"         BIGINT          NOT NULL PRIMARY KEY,
    "sku_id"     BIGINT          NOT NULL,
    "user_id"    BIGINT,
    "guild_id"   BIGINT,
    "type"       SMALLINT        NOT NULL,
    "starts_at"  TIMESTAMPTZ(3),
    "ends_at"    TIMESTAMPTZ(3),
    "deleted"    BOOLEAN         NOT NULL DEFAULT FALSE,
    -- when a booster was put in their inventory, so it's only given once
    "granted_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    "updated_at" TIMESTAMPTZ(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
);
CREATE INDEX entitlements_user_id_idx ON public.entitlements ("user_id");
CREATE INDEX entitlements_guild_id_idx ON public.entitlements ("guild_id");

-- boosters someone has used, until they run out
CREATE TABLE public.boosts (
    "user_id" BIGINT          NOT NULL,
    "kind"    TEXT            NOT NULL,
    "ends_at" TIMESTAMPTZ(3)  NOT NULL,
    PRIMARY KEY ("user_id", "kind")
);

-- the server each premium user gives their premium to
CREATE TABLE public.premium_guilds (
    "user_id"    BIGINT          NOT NULL PRIMARY KEY,
    "guild_id"   BIGINT          NOT NULL,
    "created_at" TIMESTAMPTZ(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
);
CREATE INDEX premium_guilds_guild_id_idx ON public.premium_guilds ("guild_id");

-- migrate:down
DROP TABLE public.premium_guilds;
DROP TABLE public.boosts;
DROP TABLE public.entitlements;
