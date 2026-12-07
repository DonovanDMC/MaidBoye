import Redis from "../db/Redis.ts";

import { getLogger } from "./Logger.ts";
import { decode, encode } from "./TextEncoding.ts";

export interface BaseState {
    action: string;
    command: string | null;
    id: number;
    user: string | null;
}

type Value = string | number | boolean | null;
type ValueType = "string" | "number" | "bigint" | "boolean" | "symbol" | "undefined" | "object" | "function";

const BASE_NAMES = ["user", "command", "action"];

/**
 * Data for buttons and menus, in their custom id. Messages already sent keep theirs, so a new format needs a new version in TextEncoding.
 * The names and types of extra values are kept in redis, under state-names and state-types
 */
export default class State {
    static MAX_LENGTH = 100;
    action: string;
    command: string | null;
    extraKeys: Array<string> = [];
    extraTypes: Array<ValueType> = [];
    extraValues: Array<Value> = [];
    user: string | null;
    constructor(user: string | null, command: string | null, action: string) {
        this.user = user;
        this.command = command;
        this.action = action;
    }

    static cancel(user: string): string {
        return this.new(user, null, "cancel").encode();
    }

    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
    static decode<T extends Record<string, unknown>>(data: string, extraNames: Array<string> = [], extraTypes: Array<string> = [], sep = ","): BaseState & T {
        const names = [...BASE_NAMES, ...extraNames];
        const types = ["string", "string", "string", ...extraTypes];
        const out: Record<string, unknown> = {};
        for (const [index, val] of decode(data).split(sep).entries()) {
            let value: unknown;
            if (val === "NULL") value = null;
            else {
                switch (types[index]) {
                    case "undefined": value = undefined; break;
                    case "boolean": value = val === "true"; break;
                    case "number": value = Number(val); break;
                    case "bigint": value = BigInt(val); break;
                    default: value = val;
                }
            }
            out[names[index] ?? `unknown${index}`] = value;
        }
        const state = out as BaseState & T;
        const match = /^(.*?)(\d+)$/.exec(state.action);
        if (match === null) {
            state.id = 0;
        } else {
            state.action = match[1]!;
            state.id = Number(match[2]);
        }
        return state;
    }

    static encode(data: Array<Value>, sep = ","): string {
        // the format has no escaping, and the old bot's ids have to keep decoding
        const split = data.find(d => typeof d === "string" && d.includes(sep));
        if (split !== undefined) throw new Error(`state value "${String(split)}" has the separator (${sep}) in it`);
        const str = encode(data.map(d => d === null ? "NULL" : String(d)).join(sep));
        if (str.length > this.MAX_LENGTH) throw new Error(`encoded state is longer than ${this.MAX_LENGTH} (${str})`);
        return str;
    }

    static exit(user: string): string {
        return this.new(user, null, "exit").encode();
    }

    static async fullDecode<T extends Record<string, unknown>>(data: string, sep = ","): Promise<BaseState & T> {
        const { action, command, id } = this.decode(data);
        const { names, types } = await this.getNamesAndTypes(command, action, id);
        return this.decode<T>(data, names, types, sep);
    }

    static async getNamesAndTypes(command: string | null, action: string, id: number): Promise<{ names: Array<string>; types: Array<string> }> {
        const key = `${command ?? "GENERAL"}:${action}${id}`;
        const [names, types] = await Promise.all([Redis.get(`state-names:${key}`), Redis.get(`state-types:${key}`)]);
        return {
            names: names === null ? [] : JSON.parse(names) as Array<string>,
            types: types === null ? [] : JSON.parse(types) as Array<string>,
        };
    }

    static new(user: string | null, command: string | null, action: string, id = 0): State {
        return new State(user, command, `${action}${id}`);
    }

    static partialExit(): string {
        return this.new(null, null, "partial-exit").encode();
    }

    encode(): string {
        for (const key of this.extraKeys) {
            if (BASE_NAMES.includes(key)) throw new Error(`Provided extra "${key}" for ${this.command ?? "NONE"}/${this.action} overrides a default value`);
        }
        this.saveNamesAndTypes().catch((err: unknown) => { getLogger("State").warn("Failed to save the names and types:", err); });
        return State.encode([this.user, this.command, this.action, ...this.extraValues]);
    }

    // not completely stateless, but anything that makes the same button again saves the same thing, so it's fine if it's lost
    async saveNamesAndTypes(): Promise<void> {
        const key = `${this.command ?? "GENERAL"}:${this.action}`;
        await Promise.all([
            Redis.set(`state-names:${key}`, JSON.stringify(this.extraKeys)),
            Redis.set(`state-types:${key}`, JSON.stringify(this.extraTypes)),
        ]);
    }

    with(key: string, value: string | number | bigint | boolean | null): this {
        this.extraValues.push(typeof value === "bigint" ? value.toString() : value);
        this.extraTypes.push(typeof value);
        this.extraKeys.push(key);
        return this;
    }
}
