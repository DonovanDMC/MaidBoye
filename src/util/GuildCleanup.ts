import DB from "../db/DB.ts";
import Webhook from "../db/Models/Webhook.ts";
import Redis, { multi, scanKeys } from "../db/Redis.ts";

import { cleanupChatFlags } from "./ChatFlags.ts";
import { getLogger } from "./Logger.ts";
import { cleanupAuditLog } from "./StaffAudit.ts";

import type MaidBoye from "../Client.ts";

// a server's data is kept for a while after we leave, in case we're added back
const RETENTION_DAYS = 30;
const log = getLogger("GuildCleanup");

export async function markJoined(guild: string): Promise<void> {
    await DB`UPDATE guilds SET left_at = NULL WHERE id = ${guild}`;
}

/** False if it was already marked, or we have nothing for it */
export async function markLeft(guild: string): Promise<boolean> {
    return (await DB`UPDATE guilds SET left_at = CURRENT_TIMESTAMP(3) WHERE id = ${guild} AND left_at IS NULL` as { count: number }).count > 0;
}

export async function purgeGuild(guild: string): Promise<void> {
    await DB.begin(async (sql) => {
        // the modlog references strikes, timed and warnings, so it goes first
        for (const table of ["modlog", "warnings", "strikes", "timed", "logevents", "autoposting", "audit_log", "chat_flags", "premium_guilds"]) await sql`DELETE FROM ${sql(table)} WHERE guild_id = ${guild}`;
        await sql`DELETE FROM guilds WHERE id = ${guild}`;
        // we're not in it anymore, so they can't be deleted on discord
        await sql`DELETE FROM webhooks WHERE guild_id = ${guild}`;
        await sql`UPDATE users SET levels = levels - ${guild}::TEXT, updated_at = CURRENT_TIMESTAMP(3) WHERE jsonb_exists(levels, ${guild})`;
    });
    const keys = [...await scanKeys(`leveling:*:${guild}`, 100_000), ...await scanKeys(`invites:${guild}:*`, 100_000)];
    if (keys.length !== 0) await Redis.send("DEL", keys);
    log.info(`Purged the data for ${guild}`);
}

async function run(client: MaidBoye): Promise<void> {
    const audits = await cleanupAuditLog();
    if (audits !== 0) log.info(`Removed ${audits} old audit log entries`);
    const flags = await cleanupChatFlags();
    if (flags !== 0) log.info(`Removed ${flags} old chat flags`);
    const webhooks = await Webhook.releaseUnused(client);
    if (webhooks !== 0) log.info(`Deleted ${webhooks} unused webhooks`);
    const rows = await DB<Array<{ id: string }>>`SELECT id FROM guilds WHERE left_at <= ${new Date(Date.now() - RETENTION_DAYS * 86_400_000)}`;
    for (const { id } of rows) {
        if (client.guilds.has(id)) await markJoined(id);
        else await purgeGuild(id);
    }
}

let interval: Timer | undefined;
export function startGuildCleanup(client: MaidBoye): void {
    if (interval) return;
    const tick = (): void => void run(client).catch((err: unknown) => {
        log.error("Failed to run:", err);
    });
    interval = setInterval(tick, 3_600_000);
    tick();
}

// guilds:daily:<dd-mm-yyyy> is that day's net change, with :joined and :left. guilds:total, guilds:joined and guilds:left are all time
export const dayKey = (date = new Date()): string => `${String(date.getDate()).padStart(2, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${date.getFullYear()}`;

export async function trackGuildJoin(): Promise<void> {
    const day = dayKey();
    await multi([["INCR", `guilds:daily:${day}`], ["INCR", `guilds:daily:${day}:joined`], ["INCR", "guilds:total"], ["INCR", "guilds:joined"]]);
}

export async function trackGuildLeave(): Promise<void> {
    const day = dayKey();
    await multi([["DECR", `guilds:daily:${day}`], ["INCR", `guilds:daily:${day}:left`], ["DECR", "guilds:total"], ["INCR", "guilds:left"]]);
}
