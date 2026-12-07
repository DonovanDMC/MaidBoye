-- migrate:up
ALTER TABLE public.autoposting ADD COLUMN "status" INT NOT NULL DEFAULT 0;

-- migrate:down
ALTER TABLE public.autoposting DROP COLUMN "status";
