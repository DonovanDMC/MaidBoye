import { ApplicationCommandOptionTypes, ApplicationCommandTypes } from "oceanic.js";

import Config from "../config/Config.ts";

import CommandHandler from "./cmd/CommandHandler.ts";
import { postDiscordplaceUsage } from "./DiscordplaceUsage.ts";
import { getLogger } from "./Logger.ts";
import { plural } from "./Strings.ts";

import type MaidBoye from "../Client.ts";

const log = getLogger("BotLists");
const INTERVAL = 15 * 60_000;

interface Stats {
    avatarUrl: string;
    commandCount: number;
    guilds: number;
    latency: number;
    name: string;
    prefixCommands: Array<object>;
    shardCount: number;
    shards: Array<number>;
    slashCommands: Array<object>;
    uptime: number;
    userCount: number;
    version: string;
}
interface List { body: (stats: Stats) => object; name: string; token: string | null; url: string }

function lists(id: string): Array<List> {
    const { topgg, discordBotList, discordList, discordBotsGG, discoverFluxpointDev, discordextremelistXyz, discordPlace, bumpedGG, discordplaceCom } = Config.botLists;
    return [
        { name: "top.gg", token: topgg, url: `https://top.gg/api/bots/${id}/stats`, body: s => ({ server_count: s.guilds, shard_count: s.shardCount, shards: s.shards }) },
        { name: "discordbotlist.com", token: discordBotList, url: `https://discordbotlist.com/api/v1/bots/${id}/stats`, body: s => ({ guilds: s.guilds }) },
        { name: "discordlist.gg", token: discordList, url: `https://api.discordlist.gg/v0/bots/${id}/guilds`, body: s => ({ count: s.guilds }) },
        { name: "discord.bots.gg", token: discordBotsGG, url: `https://discord.bots.gg/api/v1/bots/${id}/stats`, body: s => ({ guildCount: s.guilds, shardCount: s.shardCount }) },
        { name: "discover.fluxpoint.dev", token: discoverFluxpointDev, url: `https://discover.fluxpoint.dev/api/bot/${id}/stats`, body: s => ({ servers: s.guilds, shards: s.shardCount }) },
        { name: "discordextremelist.xyz", token: discordextremelistXyz, url: `https://discordextremelist.xyz/v2/bot/${id}/stats`, body: s => ({ guildCount: s.guilds, shardCount: s.shardCount }) },
        { name: "discord.place", token: discordPlace, url: `https://api.discord.place/bots/${id}/stats`, body: s => ({ command_count: s.commandCount, server_count: s.guilds }) },
        { name: "bumped.gg", token: bumpedGG, url: `https://bumped.gg/api/v1/bots/${id}/stats`, body: s => ({ serverCount: s.guilds, shardCount: s.shardCount }) },
        {
            name: "discordplace.com",
            token: discordplaceCom,
            url: "https://discordplace.com/api/v1/bot/sync",
            body: s => ({
                name: s.name,
                avatarUrl: s.avatarUrl,
                slashCommands: s.slashCommands,
                prefixCommands: s.prefixCommands,
                guildCount: s.guilds,
                userCount: s.userCount,
                latency: s.latency,
                shardCount: s.shardCount,
                uptime: s.uptime,
                version: s.version,
            }),
        },
    ];
}

// discordplace.com is a special snowflake, and I don't care to type this better
function buildSlashCommands(): Array<object> {
    const commands = CommandHandler.all.map(cmd => cmd.toJSON());
    const slashCommands: Array<object> = [];
    for (const cmd of commands) {
        if (cmd.type === ApplicationCommandTypes.CHAT_INPUT) {
            slashCommands.push({
                name: cmd.name,
                description: cmd.description,
                options: cmd.options?.map(opt => ({
                    name: opt.name,
                    description: opt.description,
                    type: ApplicationCommandOptionTypes[opt.type],
                    required: !!opt.required,
                    choices: "choices" in opt && opt.choices ? opt.choices.map(c => ({ name: c.name, value: c.value })) : [],
                    minLength: "minLength" in opt ? opt.minLength : undefined,
                    maxLength: "maxLength" in opt ? opt.maxLength : undefined,
                    minValue: "minValue" in opt ? opt.minValue : undefined,
                    maxValue: "maxValue" in opt ? opt.maxValue : undefined,
                })) ?? [],
            });
        } else {
            slashCommands.push({ name: cmd.name });
        }
    }

    return slashCommands;
}

export async function postBotListStats(client: MaidBoye): Promise<void> {
    const stats: Stats = {
        commandCount: CommandHandler.all.length,
        guilds: client.guilds.size,
        shardCount: client.shards.size,
        shards: client.shards.map(shard => client.guilds.filter(guild => guild.shard.id === shard.id).length),
        latency: Math.floor(client.shards.reduce((a, b) => a + b.latency, 0) / client.shards.size),
        uptime: Math.floor(process.uptime()), // errors with decimals
        version: `${Config.version}-${Config.gitCommit}`,
        userCount: client.guilds.reduce((a, b) => a + b.memberCount, 0),
        name: client.user.username,
        avatarUrl: client.user.avatarURL("png"),
        slashCommands: buildSlashCommands(),
        prefixCommands: [],
    };
    const success: Array<string> = [], fail: Array<[name: string, details: string]> = [];
    for (const list of lists(client.user.id).filter(list => list.token !== null)) {
        const res = await fetch(list.url, {
            method: "POST",
            headers: { "Authorization": list.token!, "Content-Type": "application/json", "User-Agent": Config.userAgent },
            body: JSON.stringify(list.body(stats)),
            signal: AbortSignal.timeout(15_000),
        }).catch((err: unknown) => {
            fail.push([list.name, String(err)]);
            return null;
        });

        if (res) {
            if (res.ok) success.push(list.name);
            else fail.push([list.name, `request returned ${res.status} ${res.statusText}`]);
        }
    }

    log.info(`Successfully posted to ${success.length} ${plural("list", success.length)}: ${success.join(", ")}`);
    if (fail.length > 0) {
        log.warn(`Failed to post to ${fail.length} ${plural("list", fail.length)}:\n${fail.map(f => `${f[0]}: ${f[1]}`).join("\n")}`);
    }

    await postDiscordplaceUsage(client).catch((err: unknown) => {
        log.warn("Failed to post usage to discordplace.com:", err);
    });
}

let started = false;
export function startBotLists(client: MaidBoye): void {
    if (started || Config.development) return;
    started = true;
    const post = (): void => void postBotListStats(client).catch((err: unknown) => { log.error("Posting the stats failed:", err); });
    post();
    setInterval(post, INTERVAL);
}
