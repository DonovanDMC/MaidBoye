import { ApplicationCommandTypes, GatewayOPCodes, InteractionTypes } from "oceanic.js";

import Redis from "../db/Redis.ts";

import { getLogger } from "./Logger.ts";

import type { StatProperties } from "../db/Models/Stat.ts";

export const SessionID = Bun.randomUUIDv7("base64url");
const session = `stats:session-${SessionID}`;

function both(key: string): Array<string> {
    return [`stats:${key}`, `${session}:${key}`];
}

function keysFor(type: keyof StatProperties, args: ReadonlyArray<unknown>): Array<string> {
    switch (type) {
        case "GATEWAY_RECIEVE": {
            const op = args[0] as GatewayOPCodes, event = args[1] as string | null;
            const keys = ["stats:gateway", `stats:gateway:${op}`, `${session}:gateway:${op}`];
            if (op === GatewayOPCodes.DISPATCH && event) keys.push(...both(`events:${event}`));
            return keys;
        }
        // only counted, nothing about what was said
        case "CHAT_REPLY": {
            return both("chat:replies");
        }
        case "CHAT_REFUSAL": {
            return both("chat:refusals");
        }
        case "FAILED_RESTRICTION": {
            return both(`restrictionFail:${args[0] as string}`);
        }
        case "INTERACTION": {
            const interactionType = args[0] as InteractionTypes, commandType = args[1] as ApplicationCommandTypes | null;
            const name = InteractionTypes[interactionType];
            const keys = both(`interactions:${name}`);
            if (interactionType === InteractionTypes.APPLICATION_COMMAND && commandType) keys.push(...both(`interactions:${name}:${ApplicationCommandTypes[commandType]}`));
            return keys;
        }
        case "READY": {
            return both("ready");
        }
        case "SAUCE_SUCCESS": {
            const method = args[1] as string;
            return [...both("sauceSuccess"), ...both(`sauceSuccess:${method}`)];
        }
        case "SAUCE_FAIL": {
            return both("sauceFail");
        }
        case "SAUCE_RATELIMITED": {
            return both("sauceRatelimited");
        }
        default: {
            return [];
        }
    }
}

export function track<K extends keyof StatProperties>(type: K, ...args: StatProperties[K]): void {
    const keys = keysFor(type, args);
    if (keys.length === 0) return;
    Promise.all(keys.map(async key => Redis.incr(key))).catch((err: unknown) => {
        getLogger("Stats").warn(`Failed to track ${type}:`, err);
    });
}
