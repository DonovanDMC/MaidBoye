import { AuditLogActionTypes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLogEmbed } from "../util/Logging.ts";
import { channelInfo } from "../util/LogInfo.ts";

import type { EmbedBuilder } from "@oceanicjs/builders";

export default defineEvent("channelCreate", async function channelCreateEvent(channel) {
    if (!("guildID" in channel)) return;
    await sendLogEmbed(this, channel.guild, LogEvents.CHANNEL_CREATE, (): EmbedBuilder => makeEmbed(true).setTitle(t("logs.titles.channelCreated")).setColor(Colors.green).addField(t("logs.titles.channelInfo"), channelInfo(channel), false),
        AuditLogActionTypes.CHANNEL_CREATE, entry => entry.targetID === channel.id);
});
