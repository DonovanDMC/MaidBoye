import { AuditLogActionTypes, ChannelTypes, SortOrderTypes, VideoQualityModes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { blameEmbed, findAuditLogEntry } from "../util/AuditLog.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { listDiff, sendLog, UpdateLog } from "../util/Logging.ts";
import { enumName } from "../util/Names.ts";
import { ms } from "../util/Time.ts";

import type { ForumEmoji } from "oceanic.js";

const seconds = (value: number, none = "None"): string => (value === 0 ? none : ms(value * 1000, { words: true }));
const emoji = (value: ForumEmoji | null): string => (value === null ? "[NONE]" : (value.id === null ? value.name ?? "[NONE]" : `<:emoji:${value.id}>`));
const get = (obj: object, key: string): unknown => (key in obj ? (obj as Record<string, unknown>)[key] : undefined);
const text = (value: unknown, none: string): string => (typeof value === "string" && value !== "" ? value : none);

export default defineEvent("channelUpdate", async function channelUpdateEvent(channel, oldChannel) {
    if (oldChannel === null || !("guildID" in channel)) return;
    await sendLog(this, channel.guildID, LogEvents.CHANNEL_UPDATE, async () => {
        const log = new UpdateLog("Channel Updated", "channel", `Channel: <#${channel.id}>`);
        if (channel.type !== oldChannel.type) {
            const name = enumName(ChannelTypes, channel.type);
            log.add(`This channel was converted into a${/^[aeiou]/i.test(name) ? "n" : ""} ${name}.`);
        }
        const both = (key: string): [unknown, unknown] | null => (key in channel && key in oldChannel ? [get(oldChannel, key), get(channel, key)] : null);
        const slow = both("rateLimitPerUser");
        if (slow) log.change("slowmode", seconds(Number(slow[0] ?? 0)), seconds(Number(slow[1] ?? 0)));
        log.change("topic", text(get(oldChannel, "topic"), ""), text(get(channel, "topic"), ""));
        // bits per second
        const bitrate = both("bitrate");
        if (bitrate) log.change("bitrate", `${Number(bitrate[0]) / 1000}kbps`, `${Number(bitrate[1]) / 1000}kbps`);
        const nsfw = both("nsfw");
        if (nsfw && nsfw[0] !== nsfw[1]) log.add(`This channel was ${nsfw[1] ? "marked" : "unmarked"} as NSFW.`);
        const region = both("rtcRegion");
        if (region) log.change("voice region", text(region[0], "Automatic"), text(region[1], "Automatic"));
        const limit = both("userLimit");
        if (limit) log.change("user limit", Number(limit[0]) === 0 ? "Unlimited" : String(limit[0]), Number(limit[1]) === 0 ? "Unlimited" : String(limit[1]));
        let overwritesChanged = false;
        if ("permissionOverwrites" in channel && "permissionOverwrites" in oldChannel) {
            const now = new Map(channel.permissionOverwrites.map(overwrite => [overwrite.id, `${overwrite.allow}:${overwrite.deny}`]));
            const before = new Map(oldChannel.permissionOverwrites.map(overwrite => [overwrite.id, `${overwrite.permission.allow}:${overwrite.permission.deny}`]));
            const target = (id: string): string => channel.guild.roles.get(id)?.name ?? (channel.guild.members.get(id)?.tag ?? id);
            const [added, removed] = listDiff([...now.keys()], [...before.keys()]);
            const changed = [...now.keys()].filter(id => before.has(id) && before.get(id) !== now.get(id));
            if (added.length !== 0 || removed.length !== 0 || changed.length !== 0) {
                overwritesChanged = true;
                log.diff("This channel's permissions were updated.", [...added.map(target), ...changed.map(id => `${target(id)} (changed)`)], removed.map(target));
            }
        }
        log.change("category", oldChannel.parentID ? `<#${oldChannel.parentID}>` : "None", channel.parentID ? `<#${channel.parentID}>` : "None");
        const quality = both("videoQualityMode");
        if (quality) log.change("video quality mode", enumName(VideoQualityModes, quality[0] as VideoQualityModes), enumName(VideoQualityModes, quality[1] as VideoQualityModes));
        // minutes
        const archive = both("defaultAutoArchiveDuration");
        if (archive) log.change("default auto archive duration", ms(Number(archive[0]) * 60_000, { words: true }), ms(Number(archive[1]) * 60_000, { words: true }));
        const tags = both("availableTags") as [Array<{ name: string }>, Array<{ name: string }>] | null;
        if (tags) log.diff("This channel's available tags were updated.", ...listDiff(tags[1].map(tag => tag.name), tags[0].map(tag => tag.name)));
        const reaction = both("defaultReactionEmoji") as [ForumEmoji | null, ForumEmoji | null] | null;
        if (reaction) log.change("default reaction emoji", emoji(reaction[0]), emoji(reaction[1]));
        const sort = both("defaultSortOrder") as [SortOrderTypes | null, SortOrderTypes | null] | null;
        if (sort) log.change("default sort order", sort[0] === null ? "Default" : enumName(SortOrderTypes, sort[0]), sort[1] === null ? "Default" : enumName(SortOrderTypes, sort[1]));
        const threadSlow = both("defaultThreadRateLimitPerUser");
        if (threadSlow) log.change("default thread slowmode", seconds(Number(threadSlow[0] ?? 0)), seconds(Number(threadSlow[1] ?? 0)));
        log.change("name", oldChannel.name, channel.name);

        const result = await log.finish(async () => findAuditLogEntry(channel.guild, AuditLogActionTypes.CHANNEL_UPDATE, entry => entry.targetID === channel.id));
        if (result && overwritesChanged) {
            const overwrites = await Promise.all(([["Create", AuditLogActionTypes.CHANNEL_OVERWRITE_CREATE], ["Update", AuditLogActionTypes.CHANNEL_OVERWRITE_UPDATE], ["Delete", AuditLogActionTypes.CHANNEL_OVERWRITE_DELETE]] as const)
                .map(async ([name, type]) => blameEmbed(`Permission Overwrite ${name}: Blame`, await findAuditLogEntry(channel.guild, type, entry => entry.targetID === channel.id))));
            result.embeds!.push(...overwrites.filter(embed => embed !== null));
        }
        return result;
    });
});
