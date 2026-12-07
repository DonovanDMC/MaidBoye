import { MessageFlags } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLog } from "../util/Logging.ts";
import { recordSnipe } from "../util/Snipes.ts";
import { truncate } from "../util/Strings.ts";

const FlagChanges: Array<[flag: number, on: string | null, off: string | null]> = [
    [MessageFlags.CROSSPOSTED, "The message was crossposted.", null],
    [MessageFlags.SUPPRESS_EMBEDS, "The embeds of this message were suppressed.", "The embeds of this message were unsuppressed."],
    [MessageFlags.SOURCE_MESSAGE_DELETED, "The message this was replying to was deleted.", null],
    [MessageFlags.HAS_THREAD, "A thread was created with this message as its starter.", null],
];

export default defineEvent("messageUpdate", async function messageUpdateEvent(message, oldMessage) {
    if (!message.guildID || oldMessage === null || message.author.bot) return;
    if (message.content !== oldMessage.content) {
        await recordSnipe("edit", message.guildID, message.channelID, { newContent: message.content, oldContent: oldMessage.content, author: message.author.id, time: Date.now() });
    }

    await sendLog(this, message.guildID, LogEvents.MESSAGE_UPDATE, () => {
        const embed = (description: string): ReturnType<typeof makeEmbed> => makeEmbed(true, message.author).setTitle("Message Updated").setColor(Colors.gold).setDescription(`${description}\n\n[[Jump Link](${message.jumpLink})]`);
        const embeds = [];
        if (message.content !== oldMessage.content) {
            embeds.push(embed("The message content was updated.")
                .addField("Old Content", truncate(oldMessage.content || "[No Content]", 1000), false)
                .addField("New Content", truncate(message.content || "[Content Was Cleared]", 1000), false)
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
