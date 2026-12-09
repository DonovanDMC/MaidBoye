-- migrate:up
-- set once someone who asked for vote reminders has been told they can vote on that list again
ALTER TABLE public.votes ADD COLUMN "reminded_at" TIMESTAMPTZ(3);
-- only the ones still waiting are looked through
CREATE INDEX votes_reminder_idx ON public.votes ("expires_at") WHERE "reminded_at" IS NULL;

-- migrate:down
DROP INDEX public.votes_reminder_idx;
ALTER TABLE public.votes DROP COLUMN "reminded_at";
