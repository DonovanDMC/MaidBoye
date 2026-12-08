import { type EmbedOptions } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLog } from "../util/Logging.ts";

export default defineEvent("threadMembersUpdate", async function threadMembersUpdateEvent(thread, addedMembers, removedMembers) {
    const list = (title: string, color: number, members: Array<{ userID: string }>): Array<EmbedOptions> => members.map(({ userID }) => makeEmbed(true).setTitle(title).setColor(color)
        .setDescription([`${t("logs.labels.thread")}: <#${thread.id}> (${thread.id})`, `${t("logs.labels.member")}: <@${userID}> (${userID})`]).toJSON());
    if (addedMembers.length !== 0) await sendLog(this, thread.guildID, LogEvents.THREAD_MEMBER_ADD, () => ({ embeds: list("Thread Member Added", Colors.green, addedMembers) }));
    if (removedMembers.length !== 0) await sendLog(this, thread.guildID, LogEvents.THREAD_MEMBER_REMOVE, () => ({ embeds: list("Thread Member Removed", Colors.red, removedMembers) }));
});
