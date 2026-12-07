-- migrate:up
-- api keys are stored as sha256 hex digests
UPDATE public.users SET apikey = encode(sha256(convert_to(apikey, 'UTF8')), 'hex') WHERE apikey IS NOT NULL;

-- migrate:down
-- hashes can't be turned back into keys, so there's nothing to undo
