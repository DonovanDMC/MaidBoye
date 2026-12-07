-- migrate:up
ALTER TABLE public.modlog
    ADD COLUMN "reason_hidden" BOOLEAN DEFAULT FALSE;

-- migrate:down
ALTER TABLE public.modlog DROP COLUMN "reason_hidden";
