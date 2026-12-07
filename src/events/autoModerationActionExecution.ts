import { Guild } from "oceanic.js";
import { AutoModerationTriggerTypes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLog } from "../util/Logging.ts";
import { automodAction } from "../util/LogInfo.ts";
import { enumName } from "../util/Names.ts";
import { truncateWords } from "../util/Strings.ts";

export default defineEvent("autoModerationActionExecution", async function autoModerationActionExecutionEvent(guild, channel, user, execution) {
    if (!(guild instanceof Guild)) return;
    await sendLog(this, guild.id, LogEvents.AUTOMOD_ACTION_EXECUTION, async () => {
        const rule = execution.rule ?? guild.autoModerationRules.get(execution.ruleID) ?? await guild.getAutoModerationRule(execution.ruleID).catch(() => null);
        const embed = makeEmbed(true).setTitle("Auto Moderation Action Executed").setColor(Colors.red)
            .addField("Execution Info", [
                `Action: ${automodAction(execution.action)}`,
                `Rule: ${rule ? `**${rule.name}** (${rule.id})` : `**Unknown** (${execution.ruleID})`}`,
                `Trigger Type: **${enumName(AutoModerationTriggerTypes, execution.ruleTriggerType)}**`,
                `User: <@${user.id}> (${user.id})`,
                ...(channel ? [`Channel: <#${channel.id}>`] : []),
            ].join("\n"), false);
        // empty without the message content intent, and fields can't be empty
        if (execution.content) embed.addField("Content", truncateWords(execution.content, 1024), false);
        if (execution.matchedContent) embed.addField("Matched Content", truncateWords(execution.matchedContent, 1024), false);
        if (execution.matchedKeyword) embed.addField("Matched Keyword", execution.matchedKeyword, false);
        return { embeds: embed.toJSON(true) };
    });
});
