import { type AnyInteractionGateway, ApplicationCommandTypes, InteractionTypes, VERSION } from "oceanic.js";

import Config from "../config/Config.ts";

import { getLogger } from "./Logger.ts";

import type MaidBoye from "../Client.ts";

// https://discordplace.com/bots/api#postUsage
const log = getLogger("DiscordplaceUsage");
const MAX_COMMANDS = 100;
const MAX_PENDING = 48;

interface Counters {
    autocompletes: number;
    commandCounts: Record<string, number>;
    commands: number;
    components: number;
    guildsAdded: number;
    guildsRemoved: number;
    interactions: number;
    modals: number;
    unanswered: number;
}
interface Batch { batchId: string; day: string; telemetry?: object; usage: Partial<Counters> & { activeUsers?: number } }

const counters = new Map<string, Counters>();
// distinct users since midnight, these are only ever sent as a count
const users = new Map<string, Set<string>>();
const pending: Array<Batch> = [];

function enabled(): boolean {
    return Config.botLists.discordplaceCom !== null && !Config.development;
}

function today(): string {
    return new Date().toISOString().slice(0, 10);
}

function countersFor(day = today()): Counters {
    let c = counters.get(day);
    if (!c) counters.set(day, c = { interactions: 0, commands: 0, components: 0, modals: 0, autocompletes: 0, unanswered: 0, guildsAdded: 0, guildsRemoved: 0, commandCounts: {} });
    return c;
}

export function trackInteraction(interaction: AnyInteractionGateway): void {
    if (!enabled()) return;
    const day = today(), c = countersFor(day);
    c.interactions++;
    let seen = users.get(day);
    if (!seen) users.set(day, seen = new Set());
    seen.add(interaction.user.id);

    switch (interaction.type) {
        case InteractionTypes.APPLICATION_COMMAND: {
            c.commands++;
            const name = interaction.data.type === ApplicationCommandTypes.CHAT_INPUT ? interaction.data.name : `${interaction.data.name} (${ApplicationCommandTypes[interaction.data.type]})`;
            if (name in c.commandCounts || Object.keys(c.commandCounts).length < MAX_COMMANDS) c.commandCounts[name] = (c.commandCounts[name] ?? 0) + 1;
            break;
        }
        case InteractionTypes.MESSAGE_COMPONENT: { c.components++; break; }
        case InteractionTypes.MODAL_SUBMIT: { c.modals++; break; }
        case InteractionTypes.APPLICATION_COMMAND_AUTOCOMPLETE: { c.autocompletes++; break; }
        default: break;
    }

    // discord shows "The application did not respond" after 3 seconds
    setTimeout(() => {
        if (!interaction.acknowledged) countersFor(day).unanswered++;
    }, 3000).unref();
}

export function trackGuild(added: boolean): void {
    if (!enabled()) return;
    countersFor()[added ? "guildsAdded" : "guildsRemoved"]++;
}

function telemetry(client: MaidBoye): object {
    const guildLocales: Record<string, number> = {};
    const guildSizes = { lt100: 0, lt1000: 0, lt10000: 0, gte10000: 0 };
    for (const guild of client.guilds.values()) {
        guildLocales[guild.preferredLocale] = (guildLocales[guild.preferredLocale] ?? 0) + 1;
        const n = guild.memberCount;
        if (n < 100) guildSizes.lt100++;
        else if (n < 1000) guildSizes.lt1000++;
        else if (n < 10_000) guildSizes.lt10000++;
        else guildSizes.gte10000++;
    }
    return { library: `oceanic.js ${VERSION}`, runtime: `bun ${Bun.version}`, guildLocales, guildSizes };
}

// batches keep their id until they go through, so a retry of one that did arrive is ignored
export async function postDiscordplaceUsage(client: MaidBoye): Promise<void> {
    const token = Config.botLists.discordplaceCom;
    if (token === null) return;
    const now = today();
    const days = new Set([...counters.keys(), ...users.keys()]);
    days.add(now);
    for (const day of days) {
        const batch: Batch = { batchId: Bun.randomUUIDv7("hex"), day, usage: { ...counters.get(day), activeUsers: users.get(day)?.size ?? 0 } };
        if (day === now) batch.telemetry = telemetry(client);
        pending.push(batch);
    }
    counters.clear();
    for (const day of users.keys()) if (day !== now) users.delete(day);
    if (pending.length > MAX_PENDING) pending.splice(0, pending.length - MAX_PENDING);

    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    while (pending.length !== 0) {
        const batch = pending[0]!;
        // anything older than yesterday is refused
        if (batch.day !== now && batch.day !== yesterday) {
            pending.shift();
            continue;
        }
        const res = await fetch("https://discordplace.com/api/v1/bot/usage", {
            method: "POST",
            headers: { "Authorization": token, "Content-Type": "application/json", "User-Agent": Config.userAgent },
            body: JSON.stringify(batch),
            signal: AbortSignal.timeout(15_000),
        });
        if (res.ok) {
            pending.shift();
            continue;
        }
        // other 4xx errors won't go through on a retry either
        if (res.status >= 400 && res.status < 500 && res.status !== 429) {
            log.warn(`Dropping usage batch for ${batch.day}, request returned ${res.status} ${res.statusText}: ${await res.text()}`);
            pending.shift();
            continue;
        }
        throw new Error(`request returned ${res.status} ${res.statusText}, ${pending.length} ${pending.length === 1 ? "batch" : "batches"} pending`);
    }
}
