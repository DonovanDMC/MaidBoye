-- migrate:up
-- chat replies someone flagged, with what they were a reply to. only kept for 30 days, see GuildCleanup.ts
CREATE TABLE public.chat_flags (
    "message_id" BIGINT             NOT NULL PRIMARY KEY,
    "channel_id" BIGINT             NOT NULL,
    "guild_id"   BIGINT,
    "author_id"  BIGINT             NOT NULL,
    "flagged_by" BIGINT             NOT NULL,
    "nsfw"       BOOLEAN            NOT NULL,
    -- null if it was deleted before the reply was flagged
    "prompt"     encrypted_text_v2,
    "response"   encrypted_text_v2  NOT NULL,
    "created_at" TIMESTAMPTZ(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
);
CREATE INDEX chat_flags_created_at_idx ON public.chat_flags ("created_at");

-- migrate:down
DROP TABLE public.chat_flags;
