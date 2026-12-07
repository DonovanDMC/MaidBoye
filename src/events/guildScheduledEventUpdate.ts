import { AuditLogActionTypes, GuildScheduledEventEntityTypes, GuildScheduledEventPrivacyLevels, GuildScheduledEventStatuses } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { findAuditLogEntry } from "../util/AuditLog.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { sendLog, UpdateLog } from "../util/Logging.ts";
import { discordTime } from "../util/Moderation.ts";
import { enumName } from "../util/Names.ts";

const channel = (id: string | null): string => (id === null ? "None" : `<#${id}>`);
const time = (value: Date | number | null): string => (value === null ? "None" : discordTime(value, "f"));

export default defineEvent("guildScheduledEventUpdate", async function guildScheduledEventUpdateEvent(event, oldEvent) {
    if (oldEvent === null) return;
    await sendLog(this, event.guildID, LogEvents.SCHEDULED_EVENT_UPDATE, async () => {
        const log = new UpdateLog("Scheduled Event Updated", "event", `Event: **${event.name}** (${event.id})`);
        log.change("channel", channel(oldEvent.channelID), channel(event.channelID));
        log.change("description", oldEvent.description ?? "None", event.description ?? "None");
        log.change("location", oldEvent.entityMetadata?.location ?? "None", event.entityMetadata?.location ?? "None");
        log.change("entity type", enumName(GuildScheduledEventEntityTypes, oldEvent.entityType), enumName(GuildScheduledEventEntityTypes, event.entityType));
        if (event.image !== oldEvent.image) log.add(`This event's cover image was ${event.image === null ? "removed" : "changed"}.`, [], { image: event.imageURL() ?? undefined });
        log.change("name", oldEvent.name, event.name);
        log.change("privacy level", enumName(GuildScheduledEventPrivacyLevels, oldEvent.privacyLevel), enumName(GuildScheduledEventPrivacyLevels, event.privacyLevel));
        log.change("end time", time(oldEvent.scheduledEndTime), time(event.scheduledEndTime));
        log.change("start time", time(oldEvent.scheduledStartTime), time(event.scheduledStartTime));
        log.change("status", enumName(GuildScheduledEventStatuses, oldEvent.status), enumName(GuildScheduledEventStatuses, event.status));
        return log.finish(async () => findAuditLogEntry(event.guild, AuditLogActionTypes.GUILD_SCHEDULED_EVENT_UPDATE, entry => entry.targetID === event.id));
    });
});
