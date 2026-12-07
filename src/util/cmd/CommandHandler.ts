import { ApplicationCommandTypes } from "oceanic.js";

import { debug, getLogger } from "../Logger.ts";
import { plural } from "../Strings.ts";
import { elapsed, now } from "../Time.ts";

import Category from "./Category.ts";
import Command, { type AnyCommand, type CommandExport } from "./Command.ts";

import type { MessageCommand, UserCommand } from "./Command.ts";

const COMMANDS_DIR = new URL("../../interactions/applicationCommands", import.meta.url).pathname;
type CommandType = ApplicationCommandTypes.CHAT_INPUT | ApplicationCommandTypes.USER | ApplicationCommandTypes.MESSAGE;

function typeOf(cmd: AnyCommand): CommandType {
    return cmd instanceof Command ? ApplicationCommandTypes.CHAT_INPUT : cmd.type as CommandType;
}

export default class CommandHandler {
    private static byName = new Map<CommandType, Map<string, AnyCommand>>([
        [ApplicationCommandTypes.CHAT_INPUT, new Map()],
        [ApplicationCommandTypes.USER, new Map()],
        [ApplicationCommandTypes.MESSAGE, new Map()],
    ]);

    static categories: Array<Category> = [];

    static get all(): Array<AnyCommand> {
        return this.categories.flatMap(cat => cat.commands);
    }

    static getCategory(name: string): Category | null {
        return this.categories.find(cat => cat.name.toLowerCase() === name.toLowerCase()) ?? null;
    }

    static getCommand(type: ApplicationCommandTypes.CHAT_INPUT, name: string): Command | null;
    static getCommand(type: ApplicationCommandTypes.USER, name: string): UserCommand | null;
    static getCommand(type: ApplicationCommandTypes.MESSAGE, name: string): MessageCommand | null;
    static getCommand(type: CommandType, name: string): AnyCommand | null;
    static getCommand(type: CommandType, name: string): AnyCommand | null {
        return this.byName.get(type)!.get(name) ?? null;
    }

    static async load(dir = COMMANDS_DIR): Promise<void> {
        const start = now();
        const indexes = [...new Bun.Glob("*/index.ts").scanSync({ cwd: dir, absolute: true })].sort();
        for (const index of indexes) {
            const { default: category } = await import(index) as { default: Category };
            if (!(category instanceof Category)) throw new TypeError(`${index} doesn't export a Category`);
            this.registerCategory(category);
            for (const cmd of category.generic) this.registerCommand(category, cmd);
            const files = [...new Bun.Glob("*.ts").scanSync({ cwd: category.dir, absolute: true })].filter(file => file !== index).sort();
            for (const file of files) await this.loadFile(category, file);
            debug("commands:load", `Loaded ${category.commands.length} ${plural("command", category.commands.length)} into the category ${category.name}`);
        }
        getLogger("CommandHandler").info(`Loaded ${this.categories.length} categories with ${this.all.length} commands in ${elapsed(start)}`);
    }

    static async loadFile(category: Category, file: string): Promise<void> {
        const exports = await import(file) as CommandExport;
        const commands = [exports.default, exports.userCommand, exports.messageCommand].filter(cmd => cmd !== undefined);
        if (commands.length === 0) {
            getLogger("CommandHandler").warn(`${file} doesn't export any commands`);
            return;
        }
        for (const cmd of commands) this.registerCommand(category, cmd);
    }

    static registerCategory(category: Category): void {
        const dup = this.getCategory(category.name);
        if (dup) throw new Error(`Duplicate category name "${category.name}" (${dup.dir}, ${category.dir})`);
        this.categories.push(category);
    }

    static registerCommand(category: Category, cmd: AnyCommand): void {
        // names are only unique within a type
        const map = this.byName.get(typeOf(cmd))!;
        const dup = map.get(cmd.name);
        if (dup) throw new Error(`Duplicate command name "${cmd.name}" in ${cmd.file} (already in ${dup.file})`);
        cmd.category = category.name;
        category.commands.push(cmd);
        map.set(cmd.name, cmd);
        debug("commands:register", `Registered ${ApplicationCommandTypes[typeOf(cmd)]} command "${cmd.name}" (${cmd.file})`);
    }
}
