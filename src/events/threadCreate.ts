import { AuditLogActionTypes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLogEmbed } from "../util/Logging.ts";
import { threadInfo } from "../util/LogInfo.ts";

import type { EmbedBuilder } from "@oceanicjs/builders";

export default defineEvent("threadCreate", async function threadCreateEvent(thread) {
    await sendLogEmbed(this, thread.guild, LogEvents.THREAD_CREATE, (): EmbedBuilder => makeEmbed(true).setTitle("Thread Created").setColor(Colors.green).addField("Thread Info", threadInfo(thread), false),
        AuditLogActionTypes.THREAD_CREATE, entry => entry.targetID === thread.id);
});
