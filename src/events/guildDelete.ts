import { Guild } from "oceanic.js";

import { defineEvent } from "../util/ClientEvent.ts";
import { trackGuild } from "../util/DiscordplaceUsage.ts";
import { markLeft, trackGuildLeave } from "../util/GuildCleanup.ts";
import { postGuildNotice } from "../util/GuildNotices.ts";
import { getLogger } from "../util/Logger.ts";

export default defineEvent("guildDelete", async function guildDeleteEvent(guild) {
    const name = guild instanceof Guild ? `${guild.name} (${guild.id})` : guild.id;
    // discord keeps sending some we've already left on every start, those aren't counted again
    if (!await markLeft(guild.id) && !(guild instanceof Guild)) {
        getLogger("GuildDelete").debug(`Already left guild ${name}`);
        return;
    }
    getLogger("GuildDelete").info(`Left guild ${name}`);
    trackGuild(false);
    await trackGuildLeave();
    if (guild instanceof Guild) await postGuildNotice(this, guild, false);
});
