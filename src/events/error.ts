import { defineEvent } from "../util/ClientEvent.ts";
import { captureError } from "../util/ErrorReporting.ts";
import { getLogger } from "../util/Logger.ts";

export default defineEvent("error", function errorEvent(info, shard) {
    getLogger(`Error${shard === undefined ? "" : ` | Shard #${shard.id}`}`).error(info);
    captureError(info, "client", shard === undefined ? undefined : `Shard #${shard.id}`);
});
