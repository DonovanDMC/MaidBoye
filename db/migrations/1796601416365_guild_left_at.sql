-- migrate:up
ALTER TABLE public.guilds
    ADD COLUMN "left_at" TIMESTAMPTZ(3) NULL;

-- migrate:down
ALTER TABLE public.guilds DROP COLUMN "left_at";
