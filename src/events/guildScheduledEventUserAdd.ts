import { GuildScheduledEvent } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLog } from "../util/Logging.ts";

export default defineEvent("guildScheduledEventUserAdd", async function guildScheduledEventUserAddEvent(event, user) {
    if (!(event instanceof GuildScheduledEvent)) return;
    await sendLog(this, event.guildID, LogEvents.SCHEDULED_EVENT_USER_ADD, () => ({
        embeds: makeEmbed(true).setTitle(t("logs.titles.scheduledEventUserAdded")).setColor(Colors.green).setDescription([`${t("logs.labels.event")}: **${event.name}** (${event.id})`, `${t("logs.labels.user")}: <@${user.id}> (${user.id})`]).toJSON(true),
    }));
});
