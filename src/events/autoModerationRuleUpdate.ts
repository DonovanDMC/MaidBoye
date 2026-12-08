import { AuditLogActionTypes, AutoModerationEventTypes, AutoModerationKeywordPresetTypes, AutoModerationTriggerTypes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { findAuditLogEntry } from "../util/AuditLog.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { listDiff, sendLog, UpdateLog } from "../util/Logging.ts";
import { automodAction } from "../util/LogInfo.ts";
import { enumName } from "../util/Names.ts";

export default defineEvent("autoModerationRuleUpdate", async function autoModerationRuleUpdateEvent(rule, oldRule) {
    if (oldRule === null) return;
    await sendLog(this, rule.guildID, LogEvents.AUTOMOD_RULE_UPDATE, async () => {
        const log = new UpdateLog(t("logs.titles.autoModerationRuleUpdated"), t("logs.nouns.rule"), `${t("logs.labels.rule")}: **${rule.name}** (${rule.id})`);
        log.diff(t("logs.automod.actions"), ...listDiff(rule.actions.map(automodAction), oldRule.actions.map(automodAction)));
        const meta = rule.triggerMetadata, oldMeta = oldRule.triggerMetadata;
        log.diff(t("logs.automod.allowList"), ...listDiff(meta.allowList ?? [], oldMeta.allowList ?? []));
        log.diff(t("logs.automod.keywords"), ...listDiff(meta.keywordFilter ?? [], oldMeta.keywordFilter ?? []));
        const limit = (type: AutoModerationTriggerTypes, value?: number): string => (type === AutoModerationTriggerTypes.MENTION_SPAM ? String(value ?? 0) : t("logs.values.na"));
        log.change(t("logs.fields.mentionLimit"), limit(oldRule.triggerType, oldMeta.mentionTotalLimit), limit(rule.triggerType, meta.mentionTotalLimit), true);
        const preset = (value: AutoModerationKeywordPresetTypes): string => enumName(AutoModerationKeywordPresetTypes, value);
        log.diff(t("logs.automod.presets"), ...listDiff((meta.presets ?? []).map(preset), (oldMeta.presets ?? []).map(preset)));
        log.change(t("logs.fields.triggerType"), enumName(AutoModerationTriggerTypes, oldRule.triggerType), enumName(AutoModerationTriggerTypes, rule.triggerType), true);
        if (rule.enabled !== oldRule.enabled) log.add(t("logs.automod.enabled", rule.enabled));
        log.change(t("logs.fields.eventType"), enumName(AutoModerationEventTypes, oldRule.eventType), enumName(AutoModerationEventTypes, rule.eventType), true);
        const channel = (id: string): string => rule.guild.channels.get(id)?.name ?? id, role = (id: string): string => rule.guild.roles.get(id)?.name ?? id;
        log.diff(t("logs.automod.exemptChannels"), ...listDiff(rule.exemptChannels.map(channel), oldRule.exemptChannels.map(channel)));
        log.diff(t("logs.automod.exemptRoles"), ...listDiff(rule.exemptRoles.map(role), oldRule.exemptRoles.map(role)));
        log.change(t("logs.fields.name"), oldRule.name, rule.name, true);
        return log.finish(async () => findAuditLogEntry(rule.guild, AuditLogActionTypes.AUTO_MODERATION_RULE_UPDATE, entry => entry.targetID === rule.id));
    });
});
