import { AuditLogActionTypes, IntegrationExpireBehaviors } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { findAuditLogEntry } from "../util/AuditLog.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { sendLog, UpdateLog } from "../util/Logging.ts";
import { enumName } from "../util/Names.ts";

const behavior = (value: IntegrationExpireBehaviors | undefined): string => (value === undefined ? "Unknown" : enumName(IntegrationExpireBehaviors, value));
const days = (value: number | undefined): string => (value === undefined ? "Unknown" : `${value} Day${value === 1 ? "" : "s"}`);

export default defineEvent("integrationUpdate", async function integrationUpdateEvent(guild, integration, oldIntegration) {
    if (oldIntegration === null) return;
    await sendLog(this, guild.id, LogEvents.INTEGRATION_UPDATE, async () => {
        const log = new UpdateLog("Integration Updated", "integration", `Integration: **${integration.name}** (${integration.id})`);
        log.change("account", `${oldIntegration.account.name} (${oldIntegration.account.id})`, `${integration.account.name} (${integration.account.id})`, true);
        if (integration.enableEmoticons !== oldIntegration.enableEmoticons) log.add(`This integration's emoticons were ${integration.enableEmoticons ? "enabled" : "disabled"}.`);
        if (integration.enabled !== oldIntegration.enabled) log.add(`This integration was ${integration.enabled ? "enabled" : "disabled"}.`);
        log.change("expire behavior", behavior(oldIntegration.expireBehavior), behavior(integration.expireBehavior), true);
        log.change("expire grace period", days(oldIntegration.expireGracePeriod), days(integration.expireGracePeriod), true);
        log.change("name", oldIntegration.name, integration.name, true);
        if (integration.revoked !== oldIntegration.revoked) log.add(`This integration was ${integration.revoked ? "revoked" : "unrevoked"}.`);
        log.change("role", oldIntegration.roleID ? `<@&${oldIntegration.roleID}>` : "None", integration.roleID ? `<@&${integration.roleID}>` : "None", true);
        log.change("user", oldIntegration.user ? `<@${oldIntegration.user.id}>` : "None", integration.user ? `<@${integration.user.id}>` : "None", true);
        return log.finish(async () => findAuditLogEntry(this.guilds.get(guild.id), AuditLogActionTypes.INTEGRATION_UPDATE, entry => entry.targetID === integration.id));
    });
});
