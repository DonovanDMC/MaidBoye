import { randomUUID } from "node:crypto";

import DB from "../db/DB.ts";
import GuildConfig from "../db/Models/GuildConfig.ts";
import { type ModLogData, ModLogType } from "../db/Models/ModLog.ts";
import Timed, { type TimedData, TimedType } from "../db/Models/Timed.ts";
import UserConfig from "../db/Models/UserConfig.ts";
import { t } from "../i18n/index.ts";

import { Colors } from "./Constants.ts";
import { getLogger } from "./Logger.ts";
import { createModLogEntry, postModLog } from "./ModLog.ts";

import type MaidBoye from "../Client.ts";

export { TimedType } from "../db/Models/Timed.ts";

// discord's longest timeout
const MAX_TIMEOUT = 28 * 86_400_000;
// renewed before running out, a few days early
const RENEW_AFTER = 25 * 86_400_000;
const NEVER = new Date("9999-12-31T00:00:00.000Z");

export async function addTimed(type: TimedType, guild: string, user: string, time: number): Promise<Timed> {
    await UserConfig.createIfNotExists(user);
    return Timed.create({ id: randomUUID(), type, guild_id: guild, user_id: user, time, expires_at: time === 0 ? NEVER : new Date(Date.now() + time * 1000) });
}

export function initialTimeout(time: number): Date {
    return new Date(Date.now() + (time === 0 ? MAX_TIMEOUT : Math.min(time * 1000, MAX_TIMEOUT)));
}

const log = getLogger("TimedModeration");

// what to do when the guild isn't there. before everything has loaded it could just not be cached yet
function guildGone(client: MaidBoye, id: string): "gone" | "wait" | null {
    if (client.guilds.has(id)) return null;
    return client.ready && !client.unavailableGuilds.has(id) ? "gone" : "wait";
}

async function expire(client: MaidBoye, row: Timed): Promise<void> {
    const state = guildGone(client, row.guildID);
    if (state === "wait") return;
    if (state === "gone") {
        await row.delete();
        return;
    }
    const guild = client.guilds.get(row.guildID)!;
    const gConfig = await GuildConfig.get(row.guildID);
    const [entry] = await DB<Array<ModLogData>>`SELECT * FROM modlog WHERE timed_id = ${row.id}`;
    const blame = entry?.blame_id ? await client.getUser(entry.blame_id) : null;
    const target = await client.getUser(row.userID);
    const name = target ? `<@${target.id}>` : `\`${row.userID}\``;
    switch (row.type) {
        case TimedType.BAN: {
            const unbanned = await guild.removeBan(row.userID, `Timed Unban (${blame?.tag ?? "Unknown"})`).then(() => true, (err: unknown) => {
                log.warn(`Failed to unban ${row.userID} in ${row.guildID}:`, err);
                return false;
            });
            if (unbanned && target) await createModLogEntry(client, { type: ModLogType.UNBAN, guild, gConfig, blame: null, reason: t("modlog.timedReason"), target });
            else if (!unbanned) await postModLog(client, { type: ModLogType.UNBAN, guild, gConfig, blame: null, caseID: 0, color: Colors.red, description: t("modlog.unbanFailed", name), title: t("modlog.unbanFailedTitle") });
            break;
        }
        case TimedType.MUTE: {
            const member = await client.getMember(row.guildID, row.userID);
            if (member?.communicationDisabledUntil) {
                const unmuted = member.communicationDisabledUntil.getTime() <= Date.now() || await member.edit({ communicationDisabledUntil: null, reason: "Timed Unmute" }).then(() => true, () => false);
                if (unmuted) await createModLogEntry(client, { type: ModLogType.UNMUTE, guild, gConfig, blame: null, reason: t("modlog.timedReason"), target: member });
                else await postModLog(client, { type: ModLogType.UNMUTE, guild, gConfig, blame: null, caseID: 0, color: Colors.red, description: t("modlog.unmuteFailed", name), title: t("modlog.unmuteFailedTitle") });
            }
            break;
        }
    }
    await row.delete();
}

async function renew(client: MaidBoye, row: Timed): Promise<void> {
    const state = guildGone(client, row.guildID);
    if (state === "wait") return;
    const member = state === "gone" ? null : await client.getMember(row.guildID, row.userID);
    if (!member?.communicationDisabledUntil) {
        await row.delete();
        return;
    }
    const until = new Date(Math.min(Date.now() + MAX_TIMEOUT, row.expiresAt.getTime()));
    const renewed = await member.edit({ communicationDisabledUntil: until.toISOString(), reason: `Mute Renewal (expiry: ${row.expiresAt.getTime() === NEVER.getTime() ? "never" : row.expiresAt.toISOString().slice(0, 10)})` }).then(() => true, () => false);
    if (!renewed) await postModLog(client, { type: ModLogType.MUTE, guild: member.guild, gConfig: await GuildConfig.get(row.guildID), blame: null, caseID: 0, color: Colors.red, description: t("modlog.renewFailed", member.id), title: t("modlog.renewFailedTitle") });
    await row.edit({ renewed_at: new Date() });
}

let running = false;
async function run(client: MaidBoye): Promise<void> {
    if (running) return;
    running = true;
    try {
        for (const data of await DB<Array<TimedData>>`SELECT * FROM timed WHERE expires_at <= CURRENT_TIMESTAMP(3)`) {
            await expire(client, new Timed(data)).catch((err: unknown) => {
                log.error(`Failed to process the expiry of ${data.id}:`, err);
            });
        }
        // renewed_at is null until the first renewal, the first timeout was set when it was made
        const before = new Date(Date.now() - RENEW_AFTER);
        for (const data of await DB<Array<TimedData>>`SELECT * FROM timed WHERE expires_at > CURRENT_TIMESTAMP(3) AND type = ${TimedType.MUTE} AND COALESCE(renewed_at, created_at) <= ${before}`) {
            await renew(client, new Timed(data)).catch((err: unknown) => {
                log.error(`Failed to renew ${data.id}:`, err);
            });
        }
    } finally {
        running = false;
    }
}

let interval: Timer | undefined;
export function startTimedModeration(client: MaidBoye): void {
    if (interval) return;
    interval = setInterval(() => void run(client).catch((err: unknown) => {
        log.error("Failed to run:", err);
    }), 60_000);
    void run(client).catch((err: unknown) => {
        log.error("Failed to run:", err);
    });
}

export function stopTimedModeration(): void {
    clearInterval(interval);
    interval = undefined;
}
