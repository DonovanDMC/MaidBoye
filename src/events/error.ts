import { defineEvent } from "../util/ClientEvent.ts";
import { captureError } from "../util/ErrorReporting.ts";
import { clientEventWebhook } from "../util/handlers/ExceptionHandler.ts";
import { getLogger } from "../util/Logger.ts";

export default defineEvent("error", function errorEvent(info, shard) {
    getLogger(`Error${shard === undefined ? "" : ` | Shard #${shard.id}`}`).error(info);
    const id = captureError(info, "client", shard === undefined ? undefined : `Shard #${shard.id}`);
    void clientEventWebhook(this, "error", info, shard, id);
});
