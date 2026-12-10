import type { ApplicationCommandTypes, InteractionTypes } from "oceanic.js";

// the stats table isn't written to (the old bot had that turned off), but the stats handler still uses these
export enum StatType {
    UNKNOWN = 0,
    GATEWAY_RECIEVE = 1,
    GATEWAY_SEND = 2,
    REST = 3,
    FAILED_RESTRICTION = 4,
    INTERACTION = 5,
    READY = 6,
    SHARD_READY = 7,
    SHARD_DISCONNECT = 8,
    SHARD_RESUME = 9,
    SAUCE_SUCCESS = 10,
    SAUCE_FAIL = 11,
    SAUCE_RATELIMITED = 12,
    CHAT_REPLY = 13,
    CHAT_REFUSAL = 14,
}

export interface StatProperties {
    CHAT_REFUSAL: [];
    CHAT_REPLY: [];
    FAILED_RESTRICTION: [restriction: string];
    GATEWAY_RECIEVE: [payload: number, event: string | null];
    GATEWAY_SEND: [];
    INTERACTION: [type: InteractionTypes, applicationCommandType: ApplicationCommandTypes | null];
    READY: [];
    REST: [statusCode: number, statusMessage: string];
    SAUCE_FAIL: [simularity: number, attempted: Array<string>];
    SAUCE_RATELIMITED: [simularity: number, attempted: Array<string>];
    SAUCE_SUCCESS: [simularity: number, method: string];
    SHARD_DISCONNECT: [id: number, code: number | null];
    SHARD_READY: [id: number];
    SHARD_RESUME: [id: number];
    UNKNOWN: [];
}
