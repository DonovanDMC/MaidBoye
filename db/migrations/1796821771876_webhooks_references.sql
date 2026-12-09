-- migrate:up
-- the webhooks were moved over by db/fixes/1796821771861_webhooks.ts, so the other tables only reference them now
-- ones without a token or channel couldn't be posted to anyway
UPDATE public.guilds SET modlog_webhook_id = NULL WHERE modlog_webhook_id IS NOT NULL AND modlog_webhook_id NOT IN (SELECT id FROM public.webhooks);
UPDATE public.guilds SET welcome_webhook_id = NULL WHERE welcome_webhook_id IS NOT NULL AND welcome_webhook_id NOT IN (SELECT id FROM public.webhooks);
UPDATE public.guilds SET settings = settings & ~(256 | 2048) WHERE settings & (256 | 2048) != 0;

ALTER TABLE public.autoposting DROP COLUMN "webhook_token", ADD FOREIGN KEY ("webhook_id") REFERENCES public.webhooks ("id");
ALTER TABLE public.logevents DROP COLUMN "webhook_token", ADD FOREIGN KEY ("webhook_id") REFERENCES public.webhooks ("id");
ALTER TABLE public.guilds
    DROP COLUMN "modlog_webhook_token", DROP COLUMN "modlog_webhook_channel_id",
    DROP COLUMN "welcome_webhook_token", DROP COLUMN "welcome_webhook_channel_id",
    ADD FOREIGN KEY ("modlog_webhook_id") REFERENCES public.webhooks ("id"),
    ADD FOREIGN KEY ("welcome_webhook_id") REFERENCES public.webhooks ("id");
-- for finding what uses a webhook
CREATE INDEX autoposting_webhook_id_idx ON public.autoposting ("webhook_id");
CREATE INDEX logevents_webhook_id_idx ON public.logevents ("webhook_id");

-- migrate:down
-- the tokens are only in the webhooks table now, encrypted
DO $$ BEGIN RAISE EXCEPTION 'webhook tokens are encrypted and can''t be moved back, restore a backup instead'; END $$;
