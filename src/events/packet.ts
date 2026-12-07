import { defineEvent } from "../util/ClientEvent.ts";
import { track } from "../util/Stats.ts";

export default defineEvent("packet", function packetEvent(packet, shard) {
    // guild creates while a shard starts up are the initial guild list, not joins
    const startup = packet.t === "GUILD_CREATE" && !shard.ready;
    track("GATEWAY_RECIEVE", packet.op, startup ? null : packet.t);
});
