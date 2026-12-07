import { AuditLogActionTypes, ChannelFlags } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { findAuditLogEntry } from "../util/AuditLog.ts";
import { getFlags } from "../util/Bits.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { sendLog, UpdateLog } from "../util/Logging.ts";
import { readableConstant } from "../util/Strings.ts";
import { ms } from "../util/Time.ts";

const slowmode = (seconds: number): string => (seconds === 0 ? "None" : ms(seconds * 1000, { words: true }));

export default defineEvent("threadUpdate", async function threadUpdateEvent(thread, oldThread) {
    if (oldThread === null) return;
    await sendLog(this, thread.guildID, LogEvents.THREAD_UPDATE, async () => {
        const log = new UpdateLog("Thread Updated", "thread", `Thread: <#${thread.id}> (${thread.id})`);
        const before = getFlags(ChannelFlags, oldThread.flags), after = getFlags(ChannelFlags, thread.flags);
        log.diff("This thread's flags were updated.", after.filter(flag => !before.includes(flag)).map(readableConstant), before.filter(flag => !after.includes(flag)).map(readableConstant));
        log.change("name", oldThread.name, thread.name, true);
        log.change("slowmode", slowmode(oldThread.rateLimitPerUser), slowmode(thread.rateLimitPerUser), true);
        const meta = thread.threadMetadata, oldMeta = oldThread.threadMetadata;
        if (meta.archived !== oldMeta.archived) log.add(`This thread was ${meta.archived ? "archived" : "unarchived"}.`);
        if (meta.locked !== oldMeta.locked) log.add(`This thread was ${meta.locked ? "locked" : "unlocked"}.`);
        if ("invitable" in meta && "invitable" in oldMeta && meta.invitable !== oldMeta.invitable) log.add(`This thread was made ${meta.invitable ? "invitable" : "uninvitable"}.`);
        return log.finish(async () => findAuditLogEntry(thread.guild, AuditLogActionTypes.THREAD_UPDATE, entry => entry.targetID === thread.id));
    });
});
