import { auditLogEntryCreated } from "../util/AuditLog.ts";
import { defineEvent } from "../util/ClientEvent.ts";

export default defineEvent("guildAuditLogEntryCreate", function guildAuditLogEntryCreateEvent(guild, entry) {
    auditLogEntryCreated(guild.id, entry);
});
