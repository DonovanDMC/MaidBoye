import type MaidBoye from "../Client.ts";
import type { ClientEvents } from "oceanic.js";

export interface ClientEvent<K extends keyof ClientEvents = keyof ClientEvents> {
    listener: (this: MaidBoye, ...args: ClientEvents[K]) => unknown;
    name: K;
}

export function defineEvent<K extends keyof ClientEvents>(name: K, listener: ClientEvent<K>["listener"]): ClientEvent<K> {
    return { name, listener };
}
