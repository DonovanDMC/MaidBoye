import { AuditLogActionTypes, type EmbedOptions, type Sticker, StickerFormatTypes, StickerTypes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { compareLists, sendLogList, UpdateLog } from "../util/Logging.ts";
import { enumName } from "../util/Names.ts";

function info(title: string, color: number, sticker: Sticker): Array<EmbedOptions> {
    const embed = makeEmbed(true).setTitle(title).setColor(color)
        .addField("Sticker Info", [
            `Name: **${sticker.name}**`,
            `ID: **${sticker.id}**`,
            `Description: **${sticker.description ?? "None"}**`,
            `Format Type: **${enumName(StickerFormatTypes, sticker.formatType)}**`,
            `Tags: **${sticker.tags}**`,
            `Type: **${enumName(StickerTypes, sticker.type)}**`,
        ].join("\n"), false);
    if (sticker.formatType !== StickerFormatTypes.LOTTIE) embed.setImage(`https://media.discordapp.net/stickers/${sticker.id}.${sticker.formatType === StickerFormatTypes.GIF ? "gif" : "png"}`);
    return [embed.toJSON()];
}

export default defineEvent("guildStickersUpdate", async function guildStickersUpdateEvent(guild, stickers, oldStickers) {
    if (oldStickers === null) return;
    const { added, removed, updated } = compareLists(stickers, oldStickers);
    await sendLogList(this, guild, LogEvents.STICKER_CREATE, added, sticker => info("Sticker Created", Colors.green, sticker), "Sticker Created: Blame", AuditLogActionTypes.STICKER_CREATE);
    await sendLogList(this, guild, LogEvents.STICKER_DELETE, removed, sticker => info("Sticker Deleted", Colors.red, sticker), "Sticker Deleted: Blame", AuditLogActionTypes.STICKER_DELETE);
    await sendLogList(this, guild, LogEvents.STICKER_UPDATE, updated.map(([sticker, old]) => ({ id: sticker.id, sticker, old })), ({ sticker, old }) => {
        const log = new UpdateLog("Sticker Updated", "sticker", `Sticker: **${sticker.name}** (${sticker.id})`);
        log.change("description", old.description ?? "None", sticker.description ?? "None", true);
        log.change("name", old.name, sticker.name, true);
        log.change("tags", old.tags, sticker.tags, true);
        return log.embeds;
    }, "Sticker Updated: Blame", AuditLogActionTypes.STICKER_UPDATE);
});
