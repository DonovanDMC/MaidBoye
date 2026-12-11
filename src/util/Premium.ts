import { DiscordRESTError, type Entitlement, type TestEntitlement } from "oceanic.js";

import Config from "../config/Config.ts";
import DB from "../db/DB.ts";
import Vote from "../db/Models/Vote.ts";
import { t } from "../i18n/index.ts";

import { Economy } from "./Constants.ts";
import { addItem, type BoosterID, Boosters, itemName, removeItem } from "./Items.ts";
import { getLogger } from "./Logger.ts";

import type MaidBoye from "../Client.ts";

const log = getLogger("Premium");

export const Perks = {
    // earning commands and claims, not games, gifts or votes
    userCoins: 1.5,
    userXP: 1.5,
    userCooldown: 0.75,
    // missing a daily by this many days still keeps the streak, instead of one
    userStreakGrace: 2,
    // everyone in the server a premium user picked
    guildXP: 1.5,
    booster: 2,
    boosterDuration: 86_400_000,
};

export type BoostKind = typeof Boosters[BoosterID]["kind"];
type AnyEntitlement = Entitlement | TestEntitlement;
interface Subscription { endsAt: Date | null; guildID: string | null; startsAt: Date | null; userID: string | null }

// only subscriptions are kept here, so checking someone doesn't need the db
const userSubs = new Map<string, Subscription>();
const consuming = new Set<string>();

const active = (sub: Subscription, now = Date.now()): boolean => (sub.startsAt === null || sub.startsAt.getTime() <= now) && (sub.endsAt === null || sub.endsAt.getTime() > now);
const endsAt = (e: AnyEntitlement): Date | null => ("endsAt" in e ? e.endsAt : null);
const startsAt = (e: AnyEntitlement): Date | null => ("startsAt" in e ? e.startsAt : null);

export function boosterForSKU(sku: string): BoosterID | null {
    if (sku === Config.premium.coinBoosterSKU) return "coin-booster";
    if (sku === Config.premium.xpBoosterSKU) return "xp-booster";
    return null;
}

export function skuForBooster(booster: BoosterID): string | null {
    return booster === "coin-booster" ? Config.premium.coinBoosterSKU : Config.premium.xpBoosterSKU;
}

/** When their premium ends, null with no end. Undefined if they don't have it */
export function userPremium(user: string): Date | null | undefined {
    const subs = [...userSubs.values()].filter(sub => sub.userID === user && active(sub));
    if (subs.length === 0) return undefined;
    return subs.some(sub => sub.endsAt === null) ? null : new Date(Math.max(...subs.map(sub => sub.endsAt!.getTime())));
}

export const isPremiumUser = (user: string): boolean => userPremium(user) !== undefined;

/** Gives their premium to a server, replacing the one they had, or takes it back with null. Returns the one it replaced */
export async function setPremiumGuild(user: string, guild: string | null): Promise<string | null> {
    const [old] = await DB<Array<{ guild_id: string }>>`SELECT guild_id FROM premium_guilds WHERE user_id = ${user}`;
    if (guild === null) await DB`DELETE FROM premium_guilds WHERE user_id = ${user}`;
    else await DB`INSERT INTO premium_guilds ${DB({ user_id: user, guild_id: guild })} ON CONFLICT (user_id) DO UPDATE SET guild_id = EXCLUDED.guild_id, created_at = CURRENT_TIMESTAMP(3)`;
    return old?.guild_id ?? null;
}

export async function premiumGuildOf(user: string): Promise<string | null> {
    const [row] = await DB<Array<{ guild_id: string }>>`SELECT guild_id FROM premium_guilds WHERE user_id = ${user}`;
    return row?.guild_id ?? null;
}

/** Who's giving the server premium, only counting those who still have it */
export async function guildSupporters(guild: string): Promise<Array<string>> {
    const rows = await DB<Array<{ user_id: string }>>`SELECT user_id FROM premium_guilds WHERE guild_id = ${guild}`;
    return rows.map(row => row.user_id).filter(isPremiumUser);
}

export const isPremiumGuild = async (guild: string | null): Promise<boolean> => guild !== null && (await guildSupporters(guild)).length !== 0;

async function thank(client: MaidBoye, user: string, content: string): Promise<void> {
    try {
        const target = await client.getUser(user);
        if (target === null) return;
        await (await target.createDM()).createMessage({ content });
    } catch {
        // closed dms, or no mutual servers
    }
}

/** Saves it, gives boosters out once, and takes them back if refunded */
export async function handleEntitlement(client: MaidBoye, e: AnyEntitlement, deleted = e.deleted): Promise<void> {
    // xmax is only 0 for a row that was just inserted, so it's new to us
    const [{ inserted }] = await DB<[{ inserted: boolean }]>`INSERT INTO entitlements ${DB({ id: e.id, sku_id: e.skuID, user_id: e.userID, guild_id: e.guildID, type: e.type, starts_at: startsAt(e), ends_at: endsAt(e), deleted })}
        ON CONFLICT (id) DO UPDATE SET starts_at = EXCLUDED.starts_at, ends_at = EXCLUDED.ends_at, deleted = EXCLUDED.deleted, updated_at = CURRENT_TIMESTAMP(3) RETURNING (xmax = 0) AS inserted`;

    const sub: Subscription = { userID: e.userID, guildID: e.guildID, startsAt: startsAt(e), endsAt: endsAt(e) };
    if (e.skuID === Config.premium.userSKU) {
        if (deleted) userSubs.delete(e.id);
        else userSubs.set(e.id, sub);
        if (inserted && !deleted && active(sub) && e.userID !== null) await thank(client, e.userID, t("commands.premium.dm.subscribed", Perks.userCoins, Perks.userXP, Perks.guildXP));
        return;
    }

    const booster = boosterForSKU(e.skuID);
    if (booster === null || e.userID === null) return;
    if (deleted) {
        // refunded. if they've used it already, there's nothing to take back
        const [granted] = await DB<Array<{ id: string }>>`UPDATE entitlements SET granted_at = NULL WHERE id = ${e.id} AND granted_at IS NOT NULL RETURNING id`;
        if (granted !== undefined && !await removeItem(e.userID, booster, 1, `refund:${e.id}`)) log.warn(`Couldn't take back a refunded ${booster} from ${e.userID} (${e.id}), it's been used`);
        return;
    }
    if (!e.consumed) {
        const given = await DB.begin<boolean>(async () => {
            const [row] = await DB<Array<{ id: string }>>`UPDATE entitlements SET granted_at = CURRENT_TIMESTAMP(3) WHERE id = ${e.id} AND granted_at IS NULL RETURNING id`;
            if (row === undefined) return false;
            await addItem(e.userID!, booster, 1, `purchase:${e.id}`);
            return true;
        });
        if (given) {
            log.info(`Gave ${e.userID} a ${booster} (${e.id})`);
            await thank(client, e.userID, t("commands.premium.dm.booster", itemName(booster), Perks.booster, Perks.boosterDuration / 3_600_000));
        }
        // until it's consumed, discord won't let them buy another. the create and an update can both come in before it is
        if (consuming.has(e.id)) return;
        consuming.add(e.id);
        await client.rest.applications.consumeEntitlement(client.application.id, e.id).catch((err: unknown) => {
            // 40022 is "Entitlement already consumed"
            if (err instanceof DiscordRESTError && err.code === 40022) return;
            log.warn(`Failed to consume ${e.id}, it's tried again on the next start:`, err);
        }).finally(() => consuming.delete(e.id));
    }
}

/** Everything discord has for us, so ones from while the bot was down aren't missed */
export async function syncEntitlements(client: MaidBoye): Promise<void> {
    if (Object.values(Config.premium).every(sku => sku === null)) return;
    let after: string | undefined, count = 0;
    for (;;) {
        const page = await client.rest.applications.getEntitlements(client.application.id, { after, limit: 100 });
        for (const e of page) await handleEntitlement(client, e);
        count += page.length;
        if (page.length < 100) break;
        after = page.at(-1)!.id;
    }
    log.info(`Synced ${count} entitlements, ${[...userSubs.values()].filter(sub => active(sub)).length} premium users`);
}

/** Uses one of their boosters, giving when it ends. Null if they don't have one. Using another before it ends adds to it */
export async function useBooster(user: string, booster: BoosterID): Promise<Date | null> {
    return DB.begin<Date | null>(async () => {
        if (!await removeItem(user, booster, 1, "boost")) return null;
        const [{ ends_at: ends }] = await DB<[{ ends_at: Date }]>`INSERT INTO boosts ${DB({ user_id: user, kind: Boosters[booster].kind, ends_at: new Date(Date.now() + Perks.boosterDuration) })}
            ON CONFLICT (user_id, kind) DO UPDATE SET ends_at = GREATEST(boosts.ends_at, CURRENT_TIMESTAMP(3)) + ${`${Perks.boosterDuration} milliseconds`}::INTERVAL RETURNING ends_at`;
        return ends;
    });
}

/** Their boosts that haven't run out, and when they do */
export async function getBoosts(user: string): Promise<Partial<Record<BoostKind, Date>>> {
    const rows = await DB<Array<{ ends_at: Date; kind: BoostKind }>>`SELECT kind, ends_at FROM boosts WHERE user_id = ${user} AND ends_at > CURRENT_TIMESTAMP(3)`;
    return Object.fromEntries(rows.map(row => [row.kind, row.ends_at]));
}

/** Only the part each one adds on top is counted, so 1.5x and 1.5x make 2x */
function combine(...multipliers: Array<number | false>): number {
    return multipliers.reduce<number>((total, m) => (m === false ? total : total + m - 1), 1);
}

export async function coinMultiplier(user: string): Promise<number> {
    const boosts = await getBoosts(user);
    return combine(isPremiumUser(user) && Perks.userCoins, boosts.coins !== undefined && Perks.booster);
}

/** Voting, their premium, the server's premium and boosters all add together */
export async function xpMultiplier(user: string, guild: string): Promise<number> {
    const [boosts, voted, server] = await Promise.all([getBoosts(user), Vote.isActive(user), isPremiumGuild(guild)]);
    return combine(voted && Economy.voterXP, isPremiumUser(user) && Perks.userXP, server && Perks.guildXP, boosts.xp !== undefined && Perks.booster);
}

export function cooldownFor(user: string, cooldown: number): number {
    return isPremiumUser(user) ? Math.round(cooldown * Perks.userCooldown) : cooldown;
}

export async function deletePremiumData(user: string): Promise<void> {
    await DB`DELETE FROM boosts WHERE user_id = ${user}`;
    await DB`DELETE FROM premium_guilds WHERE user_id = ${user}`;
    // what's still active comes back from discord on the next start, without boosters being given again
    await DB`DELETE FROM entitlements WHERE user_id = ${user}`;
}
