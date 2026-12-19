import { AuditLogActionTypes, ChannelTypes, SortOrderTypes, VideoQualityModes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { blameEmbed, findAuditLogEntry } from "../util/AuditLog.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { listDiff, sendLog, UpdateLog } from "../util/Logging.ts";
import { enumName } from "../util/Names.ts";
import { ms } from "../util/Time.ts";

import type { ForumEmoji } from "oceanic.js";

const seconds = (value: number, none = t("logs.values.none")): string => (value === 0 ? none : ms(value * 1000, { words: true }));
const emoji = (value: ForumEmoji | null): string => (value === null ? t("logs.values.noneBracket") : (value.id === null ? value.name ?? t("logs.values.noneBracket") : `<:emoji:${value.id}>`));
const get = (obj: object, key: string): unknown => (key in obj ? (obj as Record<string, unknown>)[key] : undefined);
const text = (value: unknown, none: string): string => (typeof value === "string" && value !== "" ? value : none);

export default defineEvent("channelUpdate", async function channelUpdateEvent(channel, oldChannel) {
    if (oldChannel === null || !("guildID" in channel)) return;
    await sendLog(this, channel.guildID, LogEvents.CHANNEL_UPDATE, async () => {
        const log = new UpdateLog(t("logs.titles.channelUpdated"), t("logs.nouns.channel"), `${t("logs.labels.channel")}: <#${channel.id}>`);
        if (channel.type !== oldChannel.type) {
            const name = enumName(ChannelTypes, channel.type);
            log.add(t("logs.channel.converted", name));
        }
        const both = (key: string): [unknown, unknown] | null => (key in channel && key in oldChannel ? [get(oldChannel, key), get(channel, key)] : null);
        const slow = both("rateLimitPerUser");
        if (slow) log.change(t("logs.fields.slowmode"), seconds(Number(slow[0] ?? 0)), seconds(Number(slow[1] ?? 0)));
        log.change(t("logs.fields.topic"), text(get(oldChannel, "topic"), ""), text(get(channel, "topic"), ""));
        // bits per second
        const bitrate = both("bitrate");
        if (bitrate) log.change(t("logs.fields.bitrate"), `${Number(bitrate[0]) / 1000}kbps`, `${Number(bitrate[1]) / 1000}kbps`);
        const nsfw = both("nsfw");
        if (nsfw && nsfw[0] !== nsfw[1]) log.add(t("logs.channel.nsfw", Boolean(nsfw[1])));
        const region = both("rtcRegion");
        if (region) log.change(t("logs.fields.voiceRegion"), text(region[0], t("logs.values.automatic")), text(region[1], t("logs.values.automatic")));
        const limit = both("userLimit");
        if (limit) log.change(t("logs.fields.userLimit"), Number(limit[0]) === 0 ? t("logs.values.unlimited") : String(limit[0]), Number(limit[1]) === 0 ? t("logs.values.unlimited") : String(limit[1]));
        let overwritesChanged = false;
        if ("permissionOverwrites" in channel && "permissionOverwrites" in oldChannel) {
            const now = new Map(channel.permissionOverwrites.map(overwrite => [overwrite.id, `${overwrite.allow}:${overwrite.deny}`]));
            const before = new Map(oldChannel.permissionOverwrites.map(overwrite => [overwrite.id, `${overwrite.permission.allow}:${overwrite.permission.deny}`]));
            const target = (id: string): string => channel.guild.roles.get(id)?.name ?? (channel.guild.members.get(id)?.tag ?? id);
            const [added, removed] = listDiff([...now.keys()], [...before.keys()]);
            const changed = [...now.keys()].filter(id => before.has(id) && before.get(id) !== now.get(id));
            if (added.length !== 0 || removed.length !== 0 || changed.length !== 0) {
                overwritesChanged = true;
                log.diff(t("logs.channel.permissions"), [...added.map(target), ...changed.map(id => t("logs.channel.changed", target(id)))], removed.map(target));
            }
        }
        log.change(t("logs.fields.category"), oldChannel.parentID ? `<#${oldChannel.parentID}>` : t("logs.values.none"), channel.parentID ? `<#${channel.parentID}>` : t("logs.values.none"));
        const quality = both("videoQualityMode");
        if (quality) log.change(t("logs.fields.videoQualityMode"), enumName(VideoQualityModes, quality[0] as VideoQualityModes), enumName(VideoQualityModes, quality[1] as VideoQualityModes));
        // minutes
        const archive = both("defaultAutoArchiveDuration");
        const archiveText = (value: unknown): string => (typeof value === "number" ? ms(value * 60_000, { words: true }) : t("logs.values.none"));
        if (archive) log.change(t("logs.fields.defaultAutoArchiveDuration"), archiveText(archive[0]), archiveText(archive[1]));
        const tags = both("availableTags") as [Array<{ name: string }>, Array<{ name: string }>] | null;
        if (tags) log.diff(t("logs.channel.tags"), ...listDiff(tags[1].map(tag => tag.name), tags[0].map(tag => tag.name)));
        const reaction = both("defaultReactionEmoji") as [ForumEmoji | null, ForumEmoji | null] | null;
        if (reaction) log.change(t("logs.fields.defaultReactionEmoji"), emoji(reaction[0]), emoji(reaction[1]));
        const sort = both("defaultSortOrder") as [SortOrderTypes | null, SortOrderTypes | null] | null;
        if (sort) log.change(t("logs.fields.defaultSortOrder"), sort[0] === null ? t("logs.values.default") : enumName(SortOrderTypes, sort[0]), sort[1] === null ? t("logs.values.default") : enumName(SortOrderTypes, sort[1]));
        const threadSlow = both("defaultThreadRateLimitPerUser");
        if (threadSlow) log.change(t("logs.fields.defaultThreadSlowmode"), seconds(Number(threadSlow[0] ?? 0)), seconds(Number(threadSlow[1] ?? 0)));
        log.change(t("logs.fields.name"), oldChannel.name, channel.name);

        const result = await log.finish(async () => findAuditLogEntry(channel.guild, AuditLogActionTypes.CHANNEL_UPDATE, entry => entry.targetID === channel.id));
        if (result && overwritesChanged) {
            const overwrites = await Promise.all(([[t("logs.overwriteActions.create"), AuditLogActionTypes.CHANNEL_OVERWRITE_CREATE], [t("logs.overwriteActions.update"), AuditLogActionTypes.CHANNEL_OVERWRITE_UPDATE], [t("logs.overwriteActions.delete"), AuditLogActionTypes.CHANNEL_OVERWRITE_DELETE]] as const)
                .map(async ([name, type]) => blameEmbed(t("logs.overwriteBlame", name), await findAuditLogEntry(channel.guild, type, entry => entry.targetID === channel.id))));
            result.embeds!.push(...overwrites.filter(embed => embed !== null));
        }
        return result;
    });
});
