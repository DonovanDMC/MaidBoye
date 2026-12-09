-- migrate:up
-- what version 2 of encrypt() in Encryption.ts makes, "v2:<iv>:<tag>:<data>" in base64url, so a raw value can't be saved by mistake
CREATE DOMAIN public.encrypted_text_v2 AS TEXT CHECK (VALUE ~ '^v2:[A-Za-z0-9_-]{16}:[A-Za-z0-9_-]{22}:[A-Za-z0-9_-]+$');
ALTER TABLE public.webhooks ALTER COLUMN "token" TYPE encrypted_text_v2;
-- api keys are only kept as their sha256, so they can be checked but never read back
ALTER TABLE public.users ADD CONSTRAINT users_apikey_hashed CHECK ("apikey" ~ '^[0-9a-f]{64}$');

-- migrate:down
ALTER TABLE public.users DROP CONSTRAINT users_apikey_hashed;
ALTER TABLE public.webhooks ALTER COLUMN "token" TYPE TEXT;
DROP DOMAIN public.encrypted_text_v2;
