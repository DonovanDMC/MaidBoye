import { defineEvent } from "../util/ClientEvent.ts";
import { clientEventWebhook } from "../util/handlers/ExceptionHandler.ts";
import { getLogger } from "../util/Logger.ts";

export default defineEvent("warn", function warnEvent(info, shard) {
    getLogger(`Warning${shard === undefined ? "" : ` | Shard #${shard.id}`}`).warn(info);
    void clientEventWebhook(this, "warn", info, shard);
});
