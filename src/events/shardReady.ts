import { defineEvent } from "../util/ClientEvent.ts";
import { shardStatus } from "../util/handlers/ShardStatus.ts";
import { getLogger } from "../util/Logger.ts";
import { track } from "../util/Stats.ts";

export default defineEvent("shardReady", async function shardReadyEvent(shard) {
    getLogger("Shards").info(`Shard #${shard.id} Ready`);
    track("SHARD_READY", shard.id);
    await shardStatus(this, shard.id, "Ready");
});
