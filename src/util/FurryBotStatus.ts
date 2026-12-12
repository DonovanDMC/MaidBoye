import { ActivityTypes, type BotActivity, Client } from "oceanic.js";

import Config from "../config/Config.ts";

import { getLogger } from "./Logger.ts";

// a custom status, since discord doesn't show watching anymore
const activities: Array<BotActivity> = [{ type: ActivityTypes.CUSTOM, name: "Visit https://maid.gay", state: "Visit https://maid.gay" }];

function connect(name: string, token: string, maxShards: number): void {
    const log = getLogger(`FurryBotStatus | ${name}`);
    // no intents or cache, it only needs to be online
    const client = new Client({
        auth: `Bot ${token}`,
        disableCache: "no-warning",
        gateway: { intents: 0, maxShards, presence: { status: "dnd", activities } },
    });
    client
        .on("shardReady", (shard) => { log.info(`Shard ${shard.id} is ready`); })
        .on("shardDisconnect", (_err, shard) => { log.warn(`Shard ${shard.id} disconnected`); })
        .on("error", (err) => { log.error(err); })
        .once("ready", () => {
            log.info("Ready");
            // it sometimes gets dropped, so it's set again every minute
            setInterval(() => {
                client.editStatus("dnd", activities).catch((err: unknown) => { log.warn("Failed to set the status:", err); });
            }, 60_000);
        });
    client.connect().catch((err: unknown) => { log.error("Failed to connect:", err); });
}

export function startFurryBotStatus(): void {
    if (Config.development) return;
    if (Config.furrybot.token) connect("FurryBot", Config.furrybot.token, 6);
    if (Config.furrybot.betaToken) connect("FurryBotBeta", Config.furrybot.betaToken, 1);
}
