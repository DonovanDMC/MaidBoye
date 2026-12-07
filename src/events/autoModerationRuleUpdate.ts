import { AuditLogActionTypes, AutoModerationEventTypes, AutoModerationKeywordPresetTypes, AutoModerationTriggerTypes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { findAuditLogEntry } from "../util/AuditLog.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { listDiff, sendLog, UpdateLog } from "../util/Logging.ts";
import { automodAction } from "../util/LogInfo.ts";
import { enumName } from "../util/Names.ts";

export default defineEvent("autoModerationRuleUpdate", async function autoModerationRuleUpdateEvent(rule, oldRule) {
    if (oldRule === null) return;
    await sendLog(this, rule.guildID, LogEvents.AUTOMOD_RULE_UPDATE, async () => {
        const log = new UpdateLog("Auto Moderation Rule Updated", "rule", `Rule: **${rule.name}** (${rule.id})`);
        log.diff("This rule's actions were updated.", ...listDiff(rule.actions.map(automodAction), oldRule.actions.map(automodAction)));
        const meta = rule.triggerMetadata, oldMeta = oldRule.triggerMetadata;
        log.diff("This rule's allow list was updated.", ...listDiff(meta.allowList ?? [], oldMeta.allowList ?? []));
        log.diff("This rule's keyword filter was updated.", ...listDiff(meta.keywordFilter ?? [], oldMeta.keywordFilter ?? []));
        const limit = (type: AutoModerationTriggerTypes, value?: number): string => (type === AutoModerationTriggerTypes.MENTION_SPAM ? String(value ?? 0) : "N/A");
        log.change("mention limit", limit(oldRule.triggerType, oldMeta.mentionTotalLimit), limit(rule.triggerType, meta.mentionTotalLimit), true);
        const preset = (value: AutoModerationKeywordPresetTypes): string => enumName(AutoModerationKeywordPresetTypes, value);
        log.diff("This rule's presets were updated.", ...listDiff((meta.presets ?? []).map(preset), (oldMeta.presets ?? []).map(preset)));
        log.change("trigger type", enumName(AutoModerationTriggerTypes, oldRule.triggerType), enumName(AutoModerationTriggerTypes, rule.triggerType), true);
        if (rule.enabled !== oldRule.enabled) log.add(`This rule was ${rule.enabled ? "enabled" : "disabled"}.`);
        log.change("event type", enumName(AutoModerationEventTypes, oldRule.eventType), enumName(AutoModerationEventTypes, rule.eventType), true);
        const channel = (id: string): string => rule.guild.channels.get(id)?.name ?? id, role = (id: string): string => rule.guild.roles.get(id)?.name ?? id;
        log.diff("This rule's exempt channels were updated.", ...listDiff(rule.exemptChannels.map(channel), oldRule.exemptChannels.map(channel)));
        log.diff("This rule's exempt roles were updated.", ...listDiff(rule.exemptRoles.map(role), oldRule.exemptRoles.map(role)));
        log.change("name", oldRule.name, rule.name, true);
        return log.finish(async () => findAuditLogEntry(rule.guild, AuditLogActionTypes.AUTO_MODERATION_RULE_UPDATE, entry => entry.targetID === rule.id));
    });
});
