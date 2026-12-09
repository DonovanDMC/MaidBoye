-- migrate:up
-- created_at is when the transaction started, so everything from one (like several achievements at once) ties, and the ids are random.
-- existing rows are numbered in the order they're stored, which is the order they were added since nothing updates them
ALTER TABLE public.economy_log ADD COLUMN "seq" BIGINT GENERATED ALWAYS AS IDENTITY;
DROP INDEX public.economy_log_user_id_created_at_idx;
CREATE INDEX economy_log_user_id_seq_idx ON public.economy_log ("user_id", "seq" DESC);

-- migrate:down
DROP INDEX public.economy_log_user_id_seq_idx;
CREATE INDEX economy_log_user_id_created_at_idx ON public.economy_log ("user_id", "created_at" DESC);
ALTER TABLE public.economy_log DROP COLUMN "seq";
