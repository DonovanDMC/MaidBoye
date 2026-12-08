import { GuildScheduledEvent } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLog } from "../util/Logging.ts";

export default defineEvent("guildScheduledEventUserRemove", async function guildScheduledEventUserRemoveEvent(event, user) {
    if (!(event instanceof GuildScheduledEvent)) return;
    await sendLog(this, event.guildID, LogEvents.SCHEDULED_EVENT_USER_REMOVE, () => ({
        embeds: makeEmbed(true).setTitle(t("logs.titles.scheduledEventUserRemoved")).setColor(Colors.red).setDescription([`${t("logs.labels.event")}: **${event.name}** (${event.id})`, `${t("logs.labels.user")}: <@${user.id}> (${user.id})`]).toJSON(true),
    }));
});
