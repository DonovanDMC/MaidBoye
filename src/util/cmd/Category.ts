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
        this.displayName = { text: name, emojiCustom: null, emojiDefault: null };
    }

    addGenericCommands(make: (file: string, name: string) => AnyChatCommand, map: Record<string, string | ((cmd: AnyChatCommand) => unknown)>): this {
        for (const [name, data] of Object.entries(map)) {
            const cmd = make(this.file, name);
            if (typeof data === "string") cmd.setDescription(data);
            else data(cmd);
            this.generic.push(cmd);
        }
        return this;
    }

    setDescription(data: string): this {
        this.description = data;
        return this;
    }

    setDisplayName(text: string, emojiDefault: string | null = null, emojiCustom: string | null = null): this {
        this.displayName = { text, emojiCustom, emojiDefault };
        return this;
    }

    setRestrictions(...data: Array<CategoryRestrictions>): this {
        this.restrictions = data;
        return this;
    }
}
