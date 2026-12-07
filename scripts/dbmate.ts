import Config from "../src/config/Config.ts";

const url = new URL(Config.databaseURL);
// dbmate wants ssl unless told otherwise, and the database is never reached over the internet
if (!url.searchParams.has("sslmode")) url.searchParams.set("sslmode", "disable");

const args = process.argv.slice(2);
// pg_dump isn't in the image, so only dump the schema when asked to
if (args[0] !== "dump" && !args.includes("--dump-schema")) args.unshift("--no-dump-schema");

const proc = Bun.spawn([`${import.meta.dir}/../node_modules/.bin/dbmate`, "--migrations-dir", `${import.meta.dir}/../db/migrations`, "--schema-file", `${import.meta.dir}/../db/schema.sql`, ...args], {
    env: { ...process.env, DATABASE_URL: url.href },
    stdio: ["inherit", "inherit", "inherit"],
});
process.exit(await proc.exited);
