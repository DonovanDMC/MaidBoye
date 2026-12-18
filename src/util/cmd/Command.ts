import {
    type AnyGuildInteraction,
    type AnyPrivateInteraction,
    type ApplicationCommandOptions,
    ApplicationCommandTypes,
    type CreateChatInputApplicationCommandOptions,
    type CreateMessageApplicationCommandOptions,
    type CreateUserApplicationCommandOptions,
    type GuildAutocompleteInteraction,
    type GuildCommandInteraction,
    type GuildComponentButtonInteraction,
    type GuildComponentMenuActionItemInteraction,
    type GuildComponentSelectMenuInteraction,
    type GuildModalSubmitInteraction,
    InteractionContextTypes,
    type PermissionName,
    Permissions,
    type PrivateAutocompleteInteraction,
    type PrivateCommandInteraction,
    type PrivateComponentButtonInteraction,
    type PrivateComponentMenuActionItemInteraction,
    type PrivateComponentSelectMenuInteraction,
    type PrivateModalSubmitInteraction,
} from "oceanic.js";

import { findText, localizations } from "../../i18n/index.ts";

import CommandOption from "./CommandOption.ts";

import type MaidBoye from "../../Client.ts";
import type GuildConfig from "../../db/Models/GuildConfig.ts";
import type UserConfig from "../../db/Models/UserConfig.ts";

export enum ValidLocation {
    BOTH = 0,
    GUILD = 1,
    PRIVATE = 2,
}

interface ValidLocationMap<G extends AnyGuildInteraction, P extends AnyPrivateInteraction> {
    [ValidLocation.BOTH]: G | P;
    [ValidLocation.GUILD]: G;
    [ValidLocation.PRIVATE]: P;
}
export type AutocompleteInteraction<V extends ValidLocation = ValidLocation.BOTH> = ValidLocationMap<GuildAutocompleteInteraction, PrivateAutocompleteInteraction>[V];
export type CommandInteraction<V extends ValidLocation = ValidLocation.BOTH> = ValidLocationMap<GuildCommandInteraction, PrivateCommandInteraction>[V];
export type ButtonComponentInteraction<V extends ValidLocation = ValidLocation.BOTH> = ValidLocationMap<GuildComponentButtonInteraction, PrivateComponentButtonInteraction>[V];
export type SelectMenuComponentInteraction<V extends ValidLocation = ValidLocation.BOTH> = ValidLocationMap<GuildComponentSelectMenuInteraction, PrivateComponentSelectMenuInteraction>[V];
export type MenuActionItemComponentInteraction<V extends ValidLocation = ValidLocation.BOTH> = ValidLocationMap<GuildComponentMenuActionItemInteraction, PrivateComponentMenuActionItemInteraction>[V];
export type ComponentInteraction<V extends ValidLocation = ValidLocation.BOTH> = ButtonComponentInteraction<V> | SelectMenuComponentInteraction<V> | MenuActionItemComponentInteraction<V>;
export type ModalSubmitInteraction<V extends ValidLocation = ValidLocation.BOTH> = ValidLocationMap<GuildModalSubmitInteraction, PrivateModalSubmitInteraction>[V];

// guildID is null in dms, not undefined like oceanic's types say
export function inGuild<T extends { guildID?: string | null }>(interaction: T): interaction is Extract<T, { guildID: string }> {
    return typeof interaction.guildID === "string";
}

export type AckString = "none" | "ephemeral" | "ephemeral-user";
export type InteractionCommandRestrictions = "beta" | "nsfw";
type Lookup<L extends boolean, T> = L extends true ? T : null;
type PermissionEntry = [perm: PermissionName, optional: boolean];

const CONTEXTS: Record<ValidLocation, Array<InteractionContextTypes>> = {
    [ValidLocation.BOTH]: [InteractionContextTypes.GUILD, InteractionContextTypes.BOT_DM],
    [ValidLocation.GUILD]: [InteractionContextTypes.GUILD],
    [ValidLocation.PRIVATE]: [InteractionContextTypes.BOT_DM],
};

async function noExecutor(this: MaidBoye): Promise<never> {
    throw new Error("command has no executor");
}

function noOptions(): Record<string, unknown> {
    return {};
}

// unset descriptions come from the text, commands.<name>.description and commands.<name>.options.<option>
// a subcommand's text is an object with its own description and options, and its options can also be shared at the top
function describe(description: string, ...keys: Array<string>): { description: string; descriptionLocalizations: Record<string, string> } {
    if (description !== "") return { description, descriptionLocalizations: {} };
    for (const key of keys.flatMap(k => [k, `${k}.description`])) {
        const found = findText(key);
        if (found !== undefined) return { description: found, descriptionLocalizations: localizations(key) };
    }
    throw new Error(`Missing description: ${keys[0]!}`);
}

function describeOptions(options: Array<ApplicationCommandOptions>, base: string, root = base): Array<ApplicationCommandOptions> {
    return options.map((option) => {
        const key = `${base}.options.${option.name}`;
        const { description, descriptionLocalizations } = describe(option.description, key, `${root}.options.${option.name}`);
        // left off when empty, options never had it
        const out = { ...option, description, ...(Object.keys(descriptionLocalizations).length === 0 ? {} : { descriptionLocalizations }) } as ApplicationCommandOptions & { options?: Array<ApplicationCommandOptions> };
        if (out.options) out.options = describeOptions(out.options, key, root);
        return out;
    });
}

abstract class BaseCommand<G extends boolean, U extends boolean, V extends ValidLocation> {
    // null goes by whether it needs a permission, see isAudited
    audit: boolean | Array<string> | null = null;
    botPermissions: Array<PermissionEntry> = [];
    category = "";
    cooldown = 0;
    defaultMemberPermissions: Array<PermissionName> = [];
    doGuildLookup = false as G;
    doUserLookup = false as U;
    file: string;
    name: string;
    restrictions: Array<InteractionCommandRestrictions> = [];
    userPermissions: Array<PermissionEntry> = [];
    validLocation = ValidLocation.BOTH as V;
    constructor(file: string, name: string) {
        this.file = file.startsWith("file:") ? Bun.fileURLToPath(file) : file;
        this.name = name;
    }

    protected baseJSON(): { contexts: Array<InteractionContextTypes>; defaultMemberPermissions: string | null; name: string; nameLocalizations: Record<string, string> } {
        return {
            contexts: CONTEXTS[this.validLocation],
            defaultMemberPermissions: this.defaultMemberPermissions.length === 0 ? null : this.defaultMemberPermissions.reduce((a, b) => a | Permissions[b], 0n).toString(),
            name: this.name,
            nameLocalizations: {},
        };
    }

    /** Whether it goes in the server's audit log, or which of its subcommands do */
    setAudit(audit: boolean | Array<string>): this {
        this.audit = audit;
        return this;
    }

    setCooldown(time: number): this {
        this.cooldown = time;
        return this;
    }

    setDefaultMemberPermissions(...permissions: Array<PermissionName>): this {
        this.defaultMemberPermissions = permissions;
        return this;
    }

    setPermissions(type: "user" | "bot", ...data: Array<[perm: PermissionName, optional?: boolean] | PermissionName>): this {
        this[`${type}Permissions`] = data.map(p => Array.isArray(p) ? [p[0], p[1] ?? false] : [p, false]);
        return this;
    }

    setRestrictions(...data: Array<InteractionCommandRestrictions>): this {
        this.restrictions = data;
        return this;
    }
}

export type RunnerFunction<T extends Record<string, unknown>, G extends boolean, U extends boolean, V extends ValidLocation>
    = (this: MaidBoye, interaction: CommandInteraction<V>, options: T, gConfig: Lookup<G, GuildConfig>, uConfig: Lookup<U, UserConfig>, cmd: Command<T, G, U, V>) => Promise<unknown>;
// void, so ack functions that don't return anything fit
// eslint-disable-next-line @typescript-eslint/no-invalid-void-type
export type AckResult = false | void | AckString;
export type AcknowledgementFunction<T extends Record<string, unknown>, G extends boolean, U extends boolean, V extends ValidLocation>
    = (this: MaidBoye, interaction: CommandInteraction<V>, options: T, ephemeralUser: boolean, cmd: Command<T, G, U, V>) => Promise<AckResult>;
export type ParseOptionsFunction<G extends boolean, U extends boolean, V extends ValidLocation, R extends Record<string, unknown> = Record<string, unknown>>
    = (this: MaidBoye, interaction: CommandInteraction<V>, cmd: Command<Record<string, never>, G, U, V>) => Promise<R> | R;

export default class Command<T extends Record<string, unknown> = Record<string, never>, G extends boolean = false, U extends boolean = false, V extends ValidLocation = ValidLocation.BOTH> extends BaseCommand<G, U, V> {
    static Option = CommandOption;
    ack: AcknowledgementFunction<T, G, U, V> | AckString | null = null;
    description = "";
    options: Array<ApplicationCommandOptions> = [];
    optionsGetter?: () => Array<ApplicationCommandOptions>;
    parseOptions: ParseOptionsFunction<G, U, V> = noOptions;
    run: RunnerFunction<T, G, U, V> = noExecutor;

    addOption(option: CommandOption | ApplicationCommandOptions): this {
        this.options.push(option instanceof CommandOption ? option.finalizeOption() : option);
        return this;
    }

    addOptions(options: Array<CommandOption | ApplicationCommandOptions>): this {
        for (const option of options) this.addOption(option);
        return this;
    }

    setAck(data: AcknowledgementFunction<T, G, U, V> | AckString): this {
        this.ack = data;
        return this;
    }

    setDescription(data: string): this {
        this.description = data;
        return this;
    }

    setExecutor(data: RunnerFunction<T, G, U, V>): this {
        this.run = data;
        return this;
    }

    setGuildLookup<L extends boolean>(data: L): Command<T, L, U, V> {
        const self = this as unknown as Command<T, L, U, V>;
        self.doGuildLookup = data;
        return self;
    }

    setOptionsGetter(get: () => Array<ApplicationCommandOptions>): this {
        this.optionsGetter = get;
        return this;
    }

    setOptionsParser<P extends ParseOptionsFunction<G, U, V>>(data: P): Command<Awaited<ReturnType<P>>, G, U, V> {
        this.parseOptions = data;
        return this as unknown as Command<Awaited<ReturnType<P>>, G, U, V>;
    }

    setUserLookup<L extends boolean>(data: L): Command<T, G, L, V> {
        const self = this as unknown as Command<T, G, L, V>;
        self.doUserLookup = data;
        return self;
    }

    setValidLocation<L extends ValidLocation>(data: L): Command<T, G, U, L> {
        const self = this as unknown as Command<T, G, U, L>;
        self.validLocation = data;
        return self;
    }

    toJSON(): CreateChatInputApplicationCommandOptions {
        const key = `commands.${this.name}`;
        return {
            ...this.baseJSON(),
            ...describe(this.description, `${key}.description`),
            nsfw: this.restrictions.includes("nsfw"),
            options: describeOptions([...this.options, ...this.optionsGetter?.() ?? []], key),
            type: ApplicationCommandTypes.CHAT_INPUT,
        };
    }
}

type OtherType = ApplicationCommandTypes.USER | ApplicationCommandTypes.MESSAGE;
export type OtherRunnerFunction<G extends boolean, U extends boolean, V extends ValidLocation>
    = (this: MaidBoye, interaction: CommandInteraction<V>, gConfig: Lookup<G, GuildConfig>, uConfig: Lookup<U, UserConfig>, cmd: OtherCommand<OtherType, G, U, V>) => Promise<unknown>;

export type OtherAcknowledgementFunction<G extends boolean, U extends boolean, V extends ValidLocation>
    = (this: MaidBoye, interaction: CommandInteraction<V>, ephemeralUser: boolean, cmd: OtherCommand<OtherType, G, U, V>) => Promise<AckResult>;

export class OtherCommand<T extends OtherType, G extends boolean = false, U extends boolean = false, V extends ValidLocation = ValidLocation.BOTH> extends BaseCommand<G, U, V> {
    ack: OtherAcknowledgementFunction<G, U, V> | AckString | null = null;
    run: OtherRunnerFunction<G, U, V> = noExecutor;
    type: T;
    constructor(type: T, file: string, name: string) {
        super(file, name);
        this.type = type;
    }

    setAck(data: OtherAcknowledgementFunction<G, U, V> | AckString): this {
        this.ack = data;
        return this;
    }

    setExecutor(data: OtherRunnerFunction<G, U, V>): this {
        this.run = data;
        return this;
    }

    setGuildLookup<L extends boolean>(data: L): OtherCommand<T, L, U, V> {
        const self = this as unknown as OtherCommand<T, L, U, V>;
        self.doGuildLookup = data;
        return self;
    }

    setUserLookup<L extends boolean>(data: L): OtherCommand<T, G, L, V> {
        const self = this as unknown as OtherCommand<T, G, L, V>;
        self.doUserLookup = data;
        return self;
    }

    setValidLocation<L extends ValidLocation>(data: L): OtherCommand<T, G, U, L> {
        const self = this as unknown as OtherCommand<T, G, U, L>;
        self.validLocation = data;
        return self;
    }

    toJSON(): CreateUserApplicationCommandOptions | CreateMessageApplicationCommandOptions {
        return { ...this.baseJSON(), type: this.type };
    }
}

export class UserCommand extends OtherCommand<ApplicationCommandTypes.USER> {
    constructor(file: string, name: string) {
        super(ApplicationCommandTypes.USER, file, name);
    }
}

export class MessageCommand extends OtherCommand<ApplicationCommandTypes.MESSAGE> {
    constructor(file: string, name: string) {
        super(ApplicationCommandTypes.MESSAGE, file, name);
    }
}

// any, since the callbacks' parameters can't be widened
/* eslint-disable @typescript-eslint/no-explicit-any */
export type AnyCommand = Command<any, any, any, any> | OtherCommand<any, any, any, any>;
export type AnyChatCommand = Command<any, any, any, any>;
/* eslint-enable @typescript-eslint/no-explicit-any */

export interface CommandExport {
    default?: AnyCommand;
    messageCommand?: MessageCommand;
    userCommand?: UserCommand;
}
