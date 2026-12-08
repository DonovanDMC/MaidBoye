import { AuditLogActionTypes, IntegrationExpireBehaviors } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { findAuditLogEntry } from "../util/AuditLog.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { sendLog, UpdateLog } from "../util/Logging.ts";
import { enumName } from "../util/Names.ts";

const behavior = (value: IntegrationExpireBehaviors | undefined): string => (value === undefined ? t("logs.values.unknown") : enumName(IntegrationExpireBehaviors, value));
const days = (value: number | undefined): string => (value === undefined ? t("logs.values.unknown") : t("logs.days", value));

export default defineEvent("integrationUpdate", async function integrationUpdateEvent(guild, integration, oldIntegration) {
    if (oldIntegration === null) return;
    await sendLog(this, guild.id, LogEvents.INTEGRATION_UPDATE, async () => {
        const log = new UpdateLog(t("logs.titles.integrationUpdated"), t("logs.nouns.integration"), `${t("logs.labels.integration")}: **${integration.name}** (${integration.id})`);
        log.change(t("logs.fields.account"), `${oldIntegration.account.name} (${oldIntegration.account.id})`, `${integration.account.name} (${integration.account.id})`, true);
        if (integration.enableEmoticons !== oldIntegration.enableEmoticons) log.add(t("logs.integration.emoticons", integration.enableEmoticons));
        if (integration.enabled !== oldIntegration.enabled) log.add(t("logs.integration.enabled", integration.enabled));
        log.change(t("logs.fields.expireBehavior"), behavior(oldIntegration.expireBehavior), behavior(integration.expireBehavior), true);
        log.change(t("logs.fields.expireGracePeriod"), days(oldIntegration.expireGracePeriod), days(integration.expireGracePeriod), true);
        log.change(t("logs.fields.name"), oldIntegration.name, integration.name, true);
        if (integration.revoked !== oldIntegration.revoked) log.add(t("logs.integration.revoked", integration.revoked));
        log.change(t("logs.fields.role"), oldIntegration.roleID ? `<@&${oldIntegration.roleID}>` : t("logs.values.none"), integration.roleID ? `<@&${integration.roleID}>` : t("logs.values.none"), true);
        log.change(t("logs.fields.user"), oldIntegration.user ? `<@${oldIntegration.user.id}>` : t("logs.values.none"), integration.user ? `<@${integration.user.id}>` : t("logs.values.none"), true);
        return log.finish(async () => findAuditLogEntry(this.guilds.get(guild.id), AuditLogActionTypes.INTEGRATION_UPDATE, entry => entry.targetID === integration.id));
    });
});
