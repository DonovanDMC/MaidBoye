import { mkdir } from "node:fs/promises";

import { ApplicationCommandTypes, type CreateApplicationCommandOptions } from "oceanic.js";

import Config from "../../config/Config.ts";
import { getLogger } from "../Logger.ts";
import { elapsed, now } from "../Time.ts";

import CommandHandler from "./CommandHandler.ts";

import type MaidBoye from "../../Client.ts";

type IDMap = Record<"chatInput" | "message" | "user", Record<string, string>>;
const KEYS = {
    [ApplicationCommandTypes.CHAT_INPUT]: "chatInput",
    [ApplicationCommandTypes.USER]: "user",
    [ApplicationCommandTypes.MESSAGE]: "message",
    [ApplicationCommandTypes.PRIMARY_ENTRY_POINT]: null,
} as const;

const file = (name: string): string => `${Config.dataDir}/${name}`;
const log = getLogger("CommandRegistration");

async function readJSON<T>(name: string, fallback: T): Promise<T> {
    const f = Bun.file(file(name));
    return await f.exists() ? await f.json() as T : fallback;
}

export async function getCommandIDs(): Promise<IDMap> {
    return readJSON<IDMap>("id-map.json", { chatInput: {}, message: {}, user: {} });
}

export async function commandMention(path: string): Promise<string> {
    const id = (await getCommandIDs()).chatInput[path.split(" ")[0]!];
    return id === undefined ? `/${path}` : `</${path}:${id}>`;
}

export async function registerCommands(client: MaidBoye, force = false): Promise<void> {
    const commands = CommandHandler.all.map(cmd => cmd.toJSON()) as Array<CreateApplicationCommandOptions>;
    const json = JSON.stringify(commands);
    const hash = Bun.hash(`${Config.useGuildCommands ? Config.developmentGuild : "global"}:${json}`).toString(16);
    const idMap = await getCommandIDs();
    const known = commands.every((cmd) => {
        const key = KEYS[cmd.type];
        return key !== null && idMap[key][cmd.name] !== undefined;
    });
    if (!force && known && await readJSON<string | null>("commands-hash.json", null) === hash) {
        log.debug("Commands are up to date, skipping registration");
        return;
    }

    const start = now();
    const registered = await (Config.useGuildCommands
        ? client.application.bulkEditGuildCommands(Config.developmentGuild, commands as never)
        : client.application.bulkEditGlobalCommands(commands)
    ).catch((err: unknown) => {
        log.error("Failed to register commands:", err);
        for (const [index, cmd] of commands.entries()) log.error(`Command at ${index}: ${cmd.name} (${ApplicationCommandTypes[cmd.type]})`);
        return null;
    });
    if (registered === null) return;

    const ids: IDMap = { chatInput: {}, message: {}, user: {} };
    for (const cmd of registered) {
        const key = KEYS[cmd.type];
        if (key !== null) ids[key][cmd.name] = cmd.id;
    }
    await mkdir(Config.dataDir, { recursive: true });
    await Bun.write(file("id-map.json"), JSON.stringify(ids));
    await Bun.write(file("commands-hash.json"), JSON.stringify(hash));
    log.info(`Registered ${commands.length} commands in ${elapsed(start)}`);
    await updateBotListCommands(commands);
}

async function updateBotListCommands(commands: Array<CreateApplicationCommandOptions>): Promise<void> {
    const key = Config.botLists.discordBotList;
    if (key === null || Config.development) return;
    const res = await fetch(`https://discordbotlist.com/api/v1/bots/${Config.client.id}/commands`, {
        method: "POST",
        headers: { "Authorization": key, "Content-Type": "application/json" },
        body: JSON.stringify(commands),
    }).catch((err: unknown) => {
        log.warn("Failed to send commands to discordbotlist.com:", err);
        return null;
    });
    if (res && !res.ok) log.warn(`discordbotlist.com responded with ${res.status} ${res.statusText}`);
}
