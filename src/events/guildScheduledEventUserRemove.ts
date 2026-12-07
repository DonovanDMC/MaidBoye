import { GuildScheduledEvent } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLog } from "../util/Logging.ts";

export default defineEvent("guildScheduledEventUserRemove", async function guildScheduledEventUserRemoveEvent(event, user) {
    if (!(event instanceof GuildScheduledEvent)) return;
    await sendLog(this, event.guildID, LogEvents.SCHEDULED_EVENT_USER_REMOVE, () => ({
        embeds: makeEmbed(true).setTitle("Scheduled Event User Removed").setColor(Colors.red).setDescription([`Event: **${event.name}** (${event.id})`, `User: <@${user.id}> (${user.id})`]).toJSON(true),
    }));
});
