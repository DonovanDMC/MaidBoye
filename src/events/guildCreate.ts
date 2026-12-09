import { setTimeout } from "node:timers/promises";

import { defineEvent } from "../util/ClientEvent.ts";
import { trackGuild } from "../util/DiscordplaceUsage.ts";
import { markJoined, trackGuildJoin } from "../util/GuildCleanup.ts";
import { postGuildNotice } from "../util/GuildNotices.ts";
import { getLogger } from "../util/Logger.ts";

export default defineEvent("guildCreate", async function guildCreateEvent(guild) {
    getLogger("GuildCreate").info(`Joined guild ${guild.name} (${guild.id})`);
    trackGuild(true);
    await trackGuildJoin();
    await markJoined(guild.id);
    await setTimeout(2000);
    await postGuildNotice(this, guild, true);
});
