-- migrate:up
CREATE TABLE public.achievements (
    "user_id"     BIGINT          NOT NULL REFERENCES public.users ("id") ON DELETE CASCADE,
    "achievement" TEXT            NOT NULL,
    "unlocked_at" TIMESTAMPTZ(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY ("user_id", "achievement")
);

-- counts for achievements that nothing else keeps track of
CREATE TABLE public.user_stats (
    "user_id" BIGINT   NOT NULL REFERENCES public.users ("id") ON DELETE CASCADE,
    "stat"    TEXT     NOT NULL,
    "value"   INTEGER  NOT NULL,
    PRIMARY KEY ("user_id", "stat")
);

-- migrate:down
DROP TABLE public.user_stats;
DROP TABLE public.achievements;
