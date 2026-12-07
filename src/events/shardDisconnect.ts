import { defineEvent } from "../util/ClientEvent.ts";
import { shardStatus } from "../util/handlers/ShardStatus.ts";
import { getLogger } from "../util/Logger.ts";
import { track } from "../util/Stats.ts";

export default defineEvent("shardDisconnect", async function shardDisconnectEvent(err, shard) {
    getLogger("Shards").error(`Shard #${shard.id} Disconnected`, err);
    const code = err !== undefined && "code" in err && typeof err.code === "number" ? err.code : null;
    track("SHARD_DISCONNECT", shard.id, code);
    await shardStatus(this, shard.id, "Disconnect");
});
