import { Guild } from "oceanic.js";

import { defineEvent } from "../util/ClientEvent.ts";
import { trackGuild } from "../util/DiscordplaceUsage.ts";
import { markLeft, trackGuildLeave } from "../util/GuildCleanup.ts";
import { postGuildNotice } from "../util/GuildNotices.ts";
import { getLogger } from "../util/Logger.ts";

export default defineEvent("guildDelete", async function guildDeleteEvent(guild) {
    getLogger("GuildDelete").info(`Left guild ${guild instanceof Guild ? `${guild.name} (${guild.id})` : guild.id}`);
    trackGuild(false);
    await trackGuildLeave();
    await markLeft(guild.id);
    if (guild instanceof Guild) await postGuildNotice(this, guild, false);
});
