import { defineEvent } from "../util/ClientEvent.ts";
import { shardStatus } from "../util/handlers/ShardStatus.ts";
import { getLogger } from "../util/Logger.ts";
import { track } from "../util/Stats.ts";

export default defineEvent("shardResume", async function shardResumeEvent(shard) {
    getLogger("Shards").info(`Shard #${shard.id} Resumed`);
    track("SHARD_RESUME", shard.id);
    await shardStatus(this, shard.id, "Resume");
});
