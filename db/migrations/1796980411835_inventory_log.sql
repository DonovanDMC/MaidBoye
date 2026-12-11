-- migrate:up
-- every change to someone's inventory, like economy_log is for coins
CREATE TABLE public.inventory_log (
    "seq"        BIGINT          GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "user_id"    BIGINT          NOT NULL REFERENCES public.users ("id") ON DELETE CASCADE,
    "item"       TEXT            NOT NULL,
    "amount"     INTEGER         NOT NULL,
    -- how many they have after
    "total"      INTEGER         NOT NULL,
    "reason"     TEXT            NOT NULL,
    "created_at" TIMESTAMPTZ(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
);
CREATE INDEX inventory_log_user_id_seq_idx ON public.inventory_log ("user_id", "seq" DESC);

-- migrate:down
DROP TABLE public.inventory_log;
