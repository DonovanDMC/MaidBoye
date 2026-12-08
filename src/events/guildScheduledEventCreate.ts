import { AuditLogActionTypes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLogEmbed } from "../util/Logging.ts";
import { scheduledEventInfo } from "../util/LogInfo.ts";

import type { EmbedBuilder } from "@oceanicjs/builders";

const withImage = (embed: EmbedBuilder, image: string | null): EmbedBuilder => (image === null ? embed : embed.setImage(image));

export default defineEvent("guildScheduledEventCreate", async function guildScheduledEventCreateEvent(event) {
    await sendLogEmbed(this, event.guild, LogEvents.SCHEDULED_EVENT_CREATE, (): EmbedBuilder => withImage(makeEmbed(true).setTitle(t("logs.titles.scheduledEventCreated")).setColor(Colors.green).addField(t("logs.titles.eventInfo"), scheduledEventInfo(event), false), event.imageURL()),
        AuditLogActionTypes.GUILD_SCHEDULED_EVENT_CREATE, entry => entry.targetID === event.id);
});
