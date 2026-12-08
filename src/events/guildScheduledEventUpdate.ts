import { AuditLogActionTypes, GuildScheduledEventEntityTypes, GuildScheduledEventPrivacyLevels, GuildScheduledEventStatuses } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { findAuditLogEntry } from "../util/AuditLog.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { sendLog, UpdateLog } from "../util/Logging.ts";
import { discordTime } from "../util/Moderation.ts";
import { enumName } from "../util/Names.ts";

const channel = (id: string | null): string => (id === null ? t("logs.values.none") : `<#${id}>`);
const time = (value: Date | number | null): string => (value === null ? t("logs.values.none") : discordTime(value, "f"));

export default defineEvent("guildScheduledEventUpdate", async function guildScheduledEventUpdateEvent(event, oldEvent) {
    if (oldEvent === null) return;
    await sendLog(this, event.guildID, LogEvents.SCHEDULED_EVENT_UPDATE, async () => {
        const log = new UpdateLog(t("logs.titles.scheduledEventUpdated"), t("logs.nouns.event"), `${t("logs.labels.event")}: **${event.name}** (${event.id})`);
        log.change(t("logs.fields.channel"), channel(oldEvent.channelID), channel(event.channelID));
        log.change(t("logs.fields.description"), oldEvent.description ?? t("logs.values.none"), event.description ?? t("logs.values.none"));
        log.change(t("logs.fields.location"), oldEvent.entityMetadata?.location ?? t("logs.values.none"), event.entityMetadata?.location ?? t("logs.values.none"));
        log.change(t("logs.fields.entityType"), enumName(GuildScheduledEventEntityTypes, oldEvent.entityType), enumName(GuildScheduledEventEntityTypes, event.entityType));
        if (event.image !== oldEvent.image) log.add(t("logs.imageChanged", t("logs.nouns.event"), t("logs.fields.coverImage"), event.image === null), [], { image: event.imageURL() ?? undefined });
        log.change(t("logs.fields.name"), oldEvent.name, event.name);
        log.change(t("logs.fields.privacyLevel"), enumName(GuildScheduledEventPrivacyLevels, oldEvent.privacyLevel), enumName(GuildScheduledEventPrivacyLevels, event.privacyLevel));
        log.change(t("logs.fields.endTime"), time(oldEvent.scheduledEndTime), time(event.scheduledEndTime));
        log.change(t("logs.fields.startTime"), time(oldEvent.scheduledStartTime), time(event.scheduledStartTime));
        log.change(t("logs.fields.status"), enumName(GuildScheduledEventStatuses, oldEvent.status), enumName(GuildScheduledEventStatuses, event.status));
        return log.finish(async () => findAuditLogEntry(event.guild, AuditLogActionTypes.GUILD_SCHEDULED_EVENT_UPDATE, entry => entry.targetID === event.id));
    });
});
