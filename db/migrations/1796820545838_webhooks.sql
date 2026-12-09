-- migrate:up
-- every webhook we post through, the tables using one reference it here. see Models/Webhook.ts
CREATE TABLE public.webhooks (
    "id"         BIGINT          NOT NULL PRIMARY KEY,
    "guild_id"   BIGINT          NOT NULL,
    "channel_id" BIGINT          NOT NULL,
    -- encrypted, see Encryption.ts
    "token"      TEXT            NOT NULL,
    -- if we made it, and so can delete it once nothing uses it
    "managed"    BOOLEAN         NOT NULL,
    -- they chose to keep it when turning something off, so it's never deleted even though we made it. the row stays so that sticks
    "kept"       BOOLEAN         NOT NULL DEFAULT FALSE,
    "created_at" TIMESTAMPTZ(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    "updated_at" TIMESTAMPTZ(3)
);
CREATE INDEX webhooks_guild_id_idx ON public.webhooks ("guild_id");

-- moved over in db/fixes/1796821771861_webhooks.ts, then the old columns go in 1796821771876_webhooks_references.sql

-- migrate:down
DROP TABLE public.webhooks;
