// dbmate runs the sql migrations in db/migrations. the fixes in db/fixes are code, like Fennec's fixers, and run
// between them in version order. both are tracked in schema_migrations
// `new <name>` makes a migration, `new <name> --fix` makes a fix
import { copyFile, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import Config from "../src/config/Config.ts";

const root = join(import.meta.dir, "..");
const MIGRATIONS = join(root, "db/migrations"), FIXES = join(root, "db/fixes");
const url = new URL(Config.databaseURL);
// dbmate wants ssl unless told otherwise, and the database is never reached over the internet
if (!url.searchParams.has("sslmode")) url.searchParams.set("sslmode", "disable");

const version = (file: string): bigint => BigInt(file.split("_")[0]!);
async function files(dir: string, ext: string): Promise<Array<string>> {
    const all = await readdir(dir).catch(() => []);
    return all.filter(file => file.endsWith(ext) && /^\d+_/.test(file)).sort((a, b) => Number(version(a) - version(b)));
}

async function dbmate(args: Array<string>, migrations = MIGRATIONS): Promise<number> {
    // pg_dump isn't in the image, so only dump the schema when asked to
    if (args[0] !== "dump" && !args.includes("--dump-schema")) args.unshift("--no-dump-schema");
    const proc = Bun.spawn([join(root, "node_modules/.bin/dbmate"), "--migrations-dir", migrations, "--schema-file", join(root, "db/schema.sql"), ...args], {
        env: { ...process.env, DATABASE_URL: url.href },
        stdio: ["inherit", "inherit", "inherit"],
    });
    return proc.exited;
}

// imported late so `new` and `dump` don't connect
async function applied(): Promise<Set<bigint>> {
    const { default: DB } = await import("../src/db/DB.ts");
    const rows = await DB<Array<{ version: string }>>`SELECT version FROM schema_migrations`.catch(() => []);
    return new Set(rows.map(row => BigInt(row.version)));
}

async function migrate(): Promise<number> {
    const { default: DB } = await import("../src/db/DB.ts");
    const done = await applied(), sql = await files(MIGRATIONS, ".sql");
    for (const fix of (await files(FIXES, ".ts")).filter(file => !done.has(version(file)))) {
        // dbmate can't stop at a version, so it's only given the migrations before this fix
        const dir = await mkdtemp(join(tmpdir(), "maidboye-migrations-"));
        try {
            for (const file of sql.filter(file => version(file) < version(fix))) await copyFile(join(MIGRATIONS, file), join(dir, file));
            const code = await dbmate(["migrate"], dir);
            if (code !== 0) return code;
        } finally {
            await rm(dir, { recursive: true, force: true });
        }
        console.log(`Applying fix: ${fix}`);
        const start = performance.now();
        const { default: run } = await import(join(FIXES, fix)) as { default: () => Promise<unknown> };
        // DB uses the transaction for everything inside, so models can be used too
        await DB.begin(async (tx) => {
            await run();
            await tx`CREATE TABLE IF NOT EXISTS schema_migrations (version VARCHAR(128) PRIMARY KEY)`;
            await tx`INSERT INTO schema_migrations (version) VALUES (${String(version(fix))})`;
        });
        console.log(`Applied fix: ${fix} in ${(performance.now() - start).toFixed(2)}ms`);
    }
    return dbmate(["migrate"]);
}

async function status(): Promise<number> {
    const code = await dbmate(["status"]);
    const done = await applied(), fixes = await files(FIXES, ".ts");
    if (fixes.length === 0) return code;
    console.log("\nFixes:");
    for (const fix of fixes) console.log(`[${done.has(version(fix)) ? "X" : " "}] ${fix}`);
    return code;
}

async function rollback(): Promise<number> {
    const latest = [...await applied()].sort((a, b) => Number(b - a))[0];
    const fix = (await files(FIXES, ".ts")).find(file => version(file) === latest);
    if (fix !== undefined) {
        console.error(`The latest change is the fix ${fix}, which can't be rolled back. Write another to undo it`);
        return 1;
    }
    return dbmate(["rollback"]);
}

async function create(name: string | undefined, fix: boolean): Promise<number> {
    if (name === undefined || !/^[\w-]+$/.test(name)) {
        console.error("Usage: new <name> [--fix]");
        return 1;
    }
    // milliseconds, like the existing ones. dbmate's own new uses another format
    const file = fix ? join(FIXES, `${Date.now()}_${name}.ts`) : join(MIGRATIONS, `${Date.now()}_${name}.sql`);
    await Bun.write(file, fix
        ? "// what this fixes\nimport DB from \"../../src/db/DB.ts\";\n\n// runs in a transaction, which DB and the models use\nexport default async function fix(): Promise<void> {\n    await DB`SELECT 1`;\n}\n"
        : "-- migrate:up\n\n\n-- migrate:down\n\n");
    console.log(`Created ${file}`);
    return 0;
}

const [command, ...rest] = process.argv.slice(2);
let code: number;
switch (command) {
    case "migrate": code = await migrate(); break;
    case "status": code = await status(); break;
    case "rollback": code = await rollback(); break;
    case "new": code = await create(rest.find(arg => !arg.startsWith("--")), rest.includes("--fix")); break;
    default: code = await dbmate([command ?? "--help", ...rest]);
}
process.exit(code);
