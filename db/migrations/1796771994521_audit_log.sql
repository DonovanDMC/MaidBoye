-- migrate:up
-- what server staff have done through the bot. type and data are turned into text when shown, see StaffAudit.ts
CREATE TABLE public.audit_log (
    "id"         UUID            NOT NULL PRIMARY KEY,
    "guild_id"   BIGINT          NOT NULL,
    "user_id"    BIGINT          NOT NULL,
    "type"       TEXT            NOT NULL,
    "data"       JSONB           NOT NULL DEFAULT '{}',
    "failed"     BOOLEAN         NOT NULL DEFAULT FALSE,
    "created_at" TIMESTAMPTZ(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
);
CREATE INDEX audit_log_guild_id_created_at_idx ON public.audit_log ("guild_id", "created_at" DESC);
CREATE INDEX audit_log_created_at_idx ON public.audit_log ("created_at");

-- migrate:down
DROP TABLE public.audit_log;
