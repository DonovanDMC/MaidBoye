import { MessageFlags } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLog } from "../util/Logging.ts";
import { recordSnipe } from "../util/Snipes.ts";
import { truncate } from "../util/Strings.ts";

const FlagChanges: Array<[flag: number, on: string | null, off: string | null]> = [
    [MessageFlags.CROSSPOSTED, t("logs.message.crossposted"), null],
    [MessageFlags.SUPPRESS_EMBEDS, t("logs.message.suppressed"), t("logs.message.unsuppressed")],
    [MessageFlags.SOURCE_MESSAGE_DELETED, t("logs.message.replyDeleted"), null],
    [MessageFlags.HAS_THREAD, t("logs.message.thread"), null],
];

export default defineEvent("messageUpdate", async function messageUpdateEvent(message, oldMessage) {
    if (!message.guildID || oldMessage === null || message.author.bot) return;
    if (message.content !== oldMessage.content) {
        await recordSnipe("edit", message.guildID, message.channelID, { newContent: message.content, oldContent: oldMessage.content, author: message.author.id, time: Date.now() });
    }

    await sendLog(this, message.guildID, LogEvents.MESSAGE_UPDATE, () => {
        const embed = (description: string): ReturnType<typeof makeEmbed> => makeEmbed(true, message.author).setTitle(t("logs.titles.messageUpdated")).setColor(Colors.gold).setDescription(`${description}\n\n[[${t("logs.jumpLink")}](${message.jumpLink})]`);
        const embeds = [];
        if (message.content !== oldMessage.content) {
            embeds.push(embed(t("logs.message.content"))
                .addField(t("logs.titles.oldContent"), truncate(oldMessage.content || t("logs.values.noContent"), 1000), false)
                .addField(t("logs.titles.newContent"), truncate(message.content || t("logs.contentCleared"), 1000), false)
                .toJSON());
        }
        const before = oldMessage.flags ?? 0;
        for (const [flag, on, off] of FlagChanges) {
            const was = (before & flag) !== 0, is = (message.flags & flag) !== 0;
            const text = !was && is ? on : (was && !is ? off : null);
            if (text !== null) embeds.push(embed(text).toJSON());
        }
        return { embeds };
    });
});
