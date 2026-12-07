-- migrate:up
-- one row per vote on a bot list. voters don't need a users row, so user_id isn't a foreign key
CREATE TABLE public.votes (
    "id"          UUID            NOT NULL PRIMARY KEY,
    "user_id"     TEXT            NOT NULL,
    "list"        TEXT            NOT NULL,
    "weight"      SMALLINT        NOT NULL DEFAULT 1,
    -- the list's own id for the vote, when it gives one. retries send the same one
    "external_id" TEXT            NULL,
    "created_at"  TIMESTAMPTZ(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    "expires_at"  TIMESTAMPTZ(3)  NOT NULL
);
CREATE UNIQUE INDEX votes_list_external_id_idx ON public.votes ("list", "external_id") WHERE "external_id" IS NOT NULL;
CREATE INDEX votes_user_id_created_at_idx ON public.votes ("user_id", "created_at" DESC);
CREATE INDEX votes_created_at_idx ON public.votes ("created_at");

-- migrate:down
DROP TABLE public.votes;
