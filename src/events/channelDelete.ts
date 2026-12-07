import { AuditLogActionTypes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLogEmbed } from "../util/Logging.ts";
import { channelInfo } from "../util/LogInfo.ts";

import type { EmbedBuilder } from "@oceanicjs/builders";

export default defineEvent("channelDelete", async function channelDeleteEvent(channel) {
    if (!("guildID" in channel)) return;
    await sendLogEmbed(this, channel.guild, LogEvents.CHANNEL_DELETE, (): EmbedBuilder => makeEmbed(true).setTitle("Channel Deleted").setColor(Colors.red).addField("Channel Info", channelInfo(channel), false),
        AuditLogActionTypes.CHANNEL_DELETE, entry => entry.targetID === channel.id);
});
