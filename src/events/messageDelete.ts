import { AuditLogActionTypes, Message } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import ModLog from "../db/Models/ModLog.ts";
import UserConfig from "../db/Models/UserConfig.ts";
import { t } from "../i18n/index.ts";
import { addBlame, findAuditLogEntry } from "../util/AuditLog.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLog } from "../util/Logging.ts";
import { recordSnipe } from "../util/Snipes.ts";
import { truncate } from "../util/Strings.ts";

export default defineEvent("messageDelete", async function messageDeleteEvent(message) {
    const guild = message instanceof Message ? message.guildID : message.guildID ?? null;
    if (!guild) return;
    const modCase = await ModLog.getFromMessage(guild, message.id);
    if (modCase) await modCase.edit({ message_id: null });
    if (!(message instanceof Message) || message.author.bot) return;

    if (message.content !== "") {
        const ref = message.referencedMessage;
        const refHidden = ref ? (await UserConfig.get(ref.author.id, false))?.preferences.disableSnipes ?? false : true;
        await recordSnipe("delete", guild, message.channelID, {
            content: message.content,
            author: message.author.id,
            time: Date.now(),
            ref: ref && !refHidden ? { link: ref.jumpLink, author: ref.author.id, content: ref.content } : null,
        });
    }

    await sendLog(this, guild, LogEvents.MESSAGE_DELETE, async () => {
        const embed = makeEmbed(true, message.author)
            .setTitle(t("logs.titles.messageDeleted"))
            .setColor(Colors.red)
            .setDescription(`In <#${message.channelID}>`)
            .addField(t("logs.titles.content"), truncate(message.content || t("logs.values.noContent"), 1000), false);
        addBlame(embed, await findAuditLogEntry(message.guild, AuditLogActionTypes.MESSAGE_DELETE, entry => entry.targetID === message.author.id && entry.options?.channelID === message.channelID));
        return { embeds: embed.toJSON(true) };
    });
});
