import { Guild } from "oceanic.js";
import { AutoModerationTriggerTypes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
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
        const embed = makeEmbed(true).setTitle(t("logs.titles.autoModerationActionExecuted")).setColor(Colors.red)
            .addField(t("logs.titles.executionInfo"), [
                `${t("logs.labels.action")}: ${automodAction(execution.action)}`,
                `${t("logs.labels.rule")}: ${rule ? `**${rule.name}** (${rule.id})` : `**Unknown** (${execution.ruleID})`}`,
                `${t("logs.labels.triggerType")}: **${enumName(AutoModerationTriggerTypes, execution.ruleTriggerType)}**`,
                `${t("logs.labels.user")}: <@${user.id}> (${user.id})`,
                ...(channel ? [`${t("logs.labels.channel")}: <#${channel.id}>`] : []),
            ].join("\n"), false);
        // empty without the message content intent, and fields can't be empty
        if (execution.content) embed.addField(t("logs.titles.content"), truncateWords(execution.content, 1024), false);
        if (execution.matchedContent) embed.addField(t("logs.titles.matchedContent"), truncateWords(execution.matchedContent, 1024), false);
        if (execution.matchedKeyword) embed.addField(t("logs.titles.matchedKeyword"), execution.matchedKeyword, false);
        return { embeds: embed.toJSON(true) };
    });
});
