-- migrate:up
CREATE EXTENSION pgcrypto;
CREATE TYPE LEVELING_ROLE AS (
	role  TEXT,
	level INT
);

-- migrate:down
DROP TYPE LEVELING_ROLE;
DROP EXTENSION pgcrypto;
