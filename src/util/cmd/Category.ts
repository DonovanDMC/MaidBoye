import { findText } from "../../i18n/index.ts";

import type { AnyChatCommand, AnyCommand } from "./Command.ts";

export type CategoryRestrictions = "beta" | "developer" | "disabled";

export default class Category {
    commands: Array<AnyCommand> = [];
    description: string | null = null;
    dir: string;
    displayName: { emojiCustom: string | null; emojiDefault: string | null; text: string };
    file: string;
    generic: Array<AnyCommand> = [];
    name: string;
    restrictions: Array<CategoryRestrictions> = [];
    constructor(name: string, file: string) {
        this.name = name;
        this.file = file.startsWith("file:") ? Bun.fileURLToPath(file) : file;
        this.dir = this.file.slice(0, this.file.lastIndexOf("/"));
        this.displayName = { text: findText(`categories.${name}.name`) ?? name, emojiCustom: null, emojiDefault: null };
        this.description = findText(`categories.${name}.description`) ?? null;
    }

    addGenericCommands(make: (file: string, name: string) => AnyChatCommand, names: Array<string>, setup?: (cmd: AnyChatCommand) => unknown): this {
        for (const name of names) {
            const cmd = make(this.file, name);
            setup?.(cmd);
            this.generic.push(cmd);
        }
        return this;
    }

    setDescription(data: string): this {
        this.description = data;
        return this;
    }

    setDisplayName(text: string): this {
        this.displayName.text = text;
        return this;
    }

    setEmojis(emojiDefault: string | null, emojiCustom: string | null = null): this {
        this.displayName.emojiDefault = emojiDefault;
        this.displayName.emojiCustom = emojiCustom;
        return this;
    }

    setRestrictions(...data: Array<CategoryRestrictions>): this {
        this.restrictions = data;
        return this;
    }
}
