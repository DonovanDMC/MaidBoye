import { defineEvent } from "../util/ClientEvent.ts";
import { getLogger } from "../util/Logger.ts";

export default defineEvent("warn", function warnEvent(info, shard) {
    getLogger(`Warning${shard === undefined ? "" : ` | Shard #${shard.id}`}`).warn(info);
});
