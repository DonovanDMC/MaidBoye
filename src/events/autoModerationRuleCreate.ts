import { AuditLogActionTypes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLogEmbed } from "../util/Logging.ts";
import { automodRuleInfo } from "../util/LogInfo.ts";

import type { EmbedBuilder } from "@oceanicjs/builders";

export default defineEvent("autoModerationRuleCreate", async function autoModerationRuleCreateEvent(rule) {
    await sendLogEmbed(this, rule.guild, LogEvents.AUTOMOD_RULE_CREATE, (): EmbedBuilder => makeEmbed(true).setTitle("Auto Moderation Rule Created").setColor(Colors.green).addField("Rule Info", automodRuleInfo(rule), false),
        AuditLogActionTypes.AUTO_MODERATION_RULE_CREATE, entry => entry.targetID === rule.id);
});
