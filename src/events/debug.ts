import { defineEvent } from "../util/ClientEvent.ts";
import { debug } from "../util/Logger.ts";

export default defineEvent("debug", function debugEvent(info, shard) {
    debug(shard === undefined ? "client" : `client:shard-${shard.id}`, info);
});
