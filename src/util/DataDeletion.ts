import DB from "../db/DB.ts";
import UserConfig, { DefaultPreferencesBits } from "../db/Models/UserConfig.ts";
import Vote from "../db/Models/Vote.ts";
import Redis, { multi, scanKeys, type Command } from "../db/Redis.ts";

import { decrypt, encrypt } from "./Encryption.ts";
import { getLogger } from "./Logger.ts";
import { deletePremiumData } from "./Premium.ts";

import type { EditSnipe, Snipe } from "./Snipes.ts";

async function deleteSnipes(id: string): Promise<void> {
    const keys = [...await scanKeys("snipe:delete:*"), ...await scanKeys("snipe:edit:*")];
    for (const key of keys) {
        const entries = await Redis.send("LRANGE", [key, "0", "-1"]) as Array<string>;
        const kept: Array<string> = [];
        for (const entry of entries) {
            const snipe = JSON.parse(decrypt(entry)) as Snipe | EditSnipe;
            if (snipe.author === id) continue;
            kept.push("ref" in snipe && snipe.ref?.author === id ? encrypt(JSON.stringify({ ...snipe, ref: null })) : entry);
        }
        if (kept.length === entries.length && kept.every((entry, i) => entry === entries[i])) continue;
        const ttl = await Redis.ttl(key);
        const commands: Array<Command> = [["DEL", key]];
        if (kept.length !== 0) {
            commands.push(["RPUSH", key, ...kept]);
            if (ttl > 0) commands.push(["EXPIRE", key, ttl]);
        }
        await multi(commands);
    }
}

export async function deleteUserData(id: string): Promise<void> {
    await DB`UPDATE users SET marriage_partners = array_remove(marriage_partners, ${id}::TEXT), updated_at = CURRENT_TIMESTAMP(3) WHERE ${id}::TEXT = ANY(marriage_partners)`;
    try {
        await UserConfig.delete(id);
    } catch (err) {
        // still referenced by moderation records, so the row is emptied instead
        if ((err as { errno?: string }).errno !== "23503") throw err;
        await DB`UPDATE users SET levels = '{}', preferences = ${String(DefaultPreferencesBits)}, marriage_partners = '{}', apikey = NULL, balance = 0, daily_at = NULL, daily_streak = 0,
            weekly_at = NULL, chores_at = NULL, rank_card = '{}', updated_at = CURRENT_TIMESTAMP(3) WHERE id = ${id}`;
        await DB`DELETE FROM inventory WHERE user_id = ${id}`;
        await DB`DELETE FROM economy_log WHERE user_id = ${id}`;
        await DB`DELETE FROM inventory_log WHERE user_id = ${id}`;
        await DB`DELETE FROM achievements WHERE user_id = ${id}`;
        await DB`DELETE FROM user_stats WHERE user_id = ${id}`;
    }
    const levels = await scanKeys(`leveling:${id}:*`);
    if (levels.length !== 0) await Redis.del(...levels);
    await deleteSnipes(id);
    // flags of their messages, and ones they made
    await DB`DELETE FROM chat_flags WHERE author_id = ${id} OR flagged_by = ${id}`;
    await Vote.deleteForUser(id);
    await deletePremiumData(id);
    getLogger("DataDeletion").info(`Deleted data for user ${id}`);
}
