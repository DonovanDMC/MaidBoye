-- migrate:up
ALTER TABLE public.users
    ADD COLUMN "apikey" TEXT;

-- migrate:down
ALTER TABLE public.users DROP COLUMN "apikey";
