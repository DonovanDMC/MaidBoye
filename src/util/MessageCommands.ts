import { existsSync } from "node:fs";

import Config from "../config/Config.ts";

import { debug } from "./Logger.ts";

import type MaidBoye from "../Client.ts";
import type { Message } from "oceanic.js";

// @mention commands, used for dev only commands
export interface MessageCommand {
    aliases: Array<string>;
    developerOnly: boolean;
    name: string;
    usage: string;
    // args is split on whitespace, input is everything after the name as it was typed
    run(this: MaidBoye, msg: Message, args: Array<string>, input: string): Promise<unknown>;
}

export function defineMessageCommand(def: Omit<MessageCommand, "aliases" | "developerOnly"> & Partial<Pick<MessageCommand, "aliases" | "developerOnly">>): MessageCommand {
    return { aliases: [], developerOnly: true, ...def };
}

const DIR = new URL("../messageCommands", import.meta.url).pathname;

export const MessageCommands = {
    commands: new Map<string, MessageCommand>(),
    // aliases and names, to the command's name
    names: new Map<string, string>(),

    get(name: string): MessageCommand | null {
        const real = this.names.get(name.toLowerCase());
        return real === undefined ? null : this.commands.get(real) ?? null;
    },

    async load(dir = DIR): Promise<void> {
        if (!existsSync(dir)) return;
        const files = [...new Bun.Glob("**/*.ts").scanSync({ cwd: dir, absolute: true })].sort();
        for (const file of files) this.register((await import(file) as { default: MessageCommand }).default, file);
        debug("messageCommands:load", `Loaded ${this.commands.size} message commands`);
    },

    register(cmd: MessageCommand | undefined, file: string): void {
        if (cmd === undefined || typeof cmd.run !== "function") throw new TypeError(`${file} doesn't export a message command`);
        for (const name of [cmd.name, ...cmd.aliases].map(n => n.toLowerCase())) {
            if (this.names.has(name)) throw new Error(`Duplicate message command name "${name}" in ${file}`);
            this.names.set(name, cmd.name);
        }
        this.commands.set(cmd.name, cmd);
    },

    /** Runs the command in a message that starts with a mention, false if it isn't one or they can't use it */
    async run(client: MaidBoye, msg: Message): Promise<boolean> {
        const match = new RegExp(`^<@!?${client.user.id}>\\s+(\\S+)(?:\\s+(.*))?$`, "s").exec(msg.content);
        if (match === null) return false;
        const cmd = this.get(match[1]!);
        // anyone else falls through to the normal message handling, like the mention replies
        if (cmd === null || (cmd.developerOnly && !Config.developers.includes(msg.author.id))) return false;
        const input = match[2]?.trim() ?? "";
        debug("messageCommands:run", `Running "${cmd.name}" for ${msg.author.id}`);
        await cmd.run.call(client, msg, input === "" ? [] : input.split(/\s+/), input);
        return true;
    },
};

/** Replies to the message without pinging anyone */
export async function replyTo(client: MaidBoye, msg: Message, content: string): Promise<void> {
    await client.rest.channels.createMessage(msg.channelID, {
        content,
        messageReference: { channelID: msg.channelID, messageID: msg.id, failIfNotExists: false },
        allowedMentions: { everyone: false, roles: false, users: false, repliedUser: false },
    });
}
