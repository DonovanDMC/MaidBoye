-- migrate:up
ALTER TABLE public.users
    ADD COLUMN "balance"      INTEGER         NOT NULL DEFAULT 0 CHECK ("balance" >= 0),
    ADD COLUMN "daily_at"     TIMESTAMPTZ(3)  NULL,
    ADD COLUMN "daily_streak" SMALLINT        NOT NULL DEFAULT 0,
    ADD COLUMN "weekly_at"    TIMESTAMPTZ(3)  NULL,
    ADD COLUMN "chores_at"    TIMESTAMPTZ(3)  NULL,
    -- the equipped rank card cosmetics, like {"accent": "...", "background": "..."}
    ADD COLUMN "rank_card"    JSONB           NOT NULL DEFAULT '{}';

-- what a server calls coins, and their emoji. null is the default
ALTER TABLE public.guilds
    ADD COLUMN "currency_name"  TEXT  NULL,
    ADD COLUMN "currency_emoji" TEXT  NULL;

-- items and cosmetics someone owns
CREATE TABLE public.inventory (
    "user_id" BIGINT   NOT NULL REFERENCES public.users ("id") ON DELETE CASCADE,
    "item"    TEXT     NOT NULL,
    "amount"  INTEGER  NOT NULL CHECK ("amount" > 0),
    PRIMARY KEY ("user_id", "item")
);

-- every change to someone's balance, for tracking down anything odd
CREATE TABLE public.economy_log (
    "id"         UUID            NOT NULL PRIMARY KEY,
    "user_id"    BIGINT          NOT NULL REFERENCES public.users ("id") ON DELETE CASCADE,
    "amount"     INTEGER         NOT NULL,
    "balance"    INTEGER         NOT NULL,
    "reason"     TEXT            NOT NULL,
    "created_at" TIMESTAMPTZ(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
);
CREATE INDEX economy_log_user_id_created_at_idx ON public.economy_log ("user_id", "created_at" DESC);
CREATE INDEX users_balance_idx ON public.users ("balance" DESC) WHERE "balance" > 0;
CREATE INDEX votes_user_id_expires_at_idx ON public.votes ("user_id", "expires_at" DESC);

-- migrate:down
DROP INDEX public.votes_user_id_expires_at_idx;
DROP TABLE public.economy_log;
DROP TABLE public.inventory;
ALTER TABLE public.guilds
    DROP COLUMN "currency_name",
    DROP COLUMN "currency_emoji";
ALTER TABLE public.users
    DROP COLUMN "balance",
    DROP COLUMN "daily_at",
    DROP COLUMN "daily_streak",
    DROP COLUMN "weekly_at",
    DROP COLUMN "chores_at",
    DROP COLUMN "rank_card";
