import { AuditLogActionTypes, type EmbedOptions, type Sticker, StickerFormatTypes, StickerTypes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { compareLists, sendLogList, UpdateLog } from "../util/Logging.ts";
import { enumName } from "../util/Names.ts";

function info(title: string, color: number, sticker: Sticker): Array<EmbedOptions> {
    const embed = makeEmbed(true).setTitle(title).setColor(color)
        .addField(t("logs.titles.stickerInfo"), [
            `${t("logs.labels.name")}: **${sticker.name}**`,
            `${t("logs.labels.id")}: **${sticker.id}**`,
            `${t("logs.labels.description")}: **${sticker.description ?? t("logs.values.none")}**`,
            `${t("logs.labels.formatType")}: **${enumName(StickerFormatTypes, sticker.formatType)}**`,
            `${t("logs.labels.tags")}: **${sticker.tags}**`,
            `${t("logs.labels.type")}: **${enumName(StickerTypes, sticker.type)}**`,
        ].join("\n"), false);
    if (sticker.formatType !== StickerFormatTypes.LOTTIE) embed.setImage(`https://media.discordapp.net/stickers/${sticker.id}.${sticker.formatType === StickerFormatTypes.GIF ? "gif" : "png"}`);
    return [embed.toJSON()];
}

export default defineEvent("guildStickersUpdate", async function guildStickersUpdateEvent(guild, stickers, oldStickers) {
    if (oldStickers === null) return;
    const { added, removed, updated } = compareLists(stickers, oldStickers);
    await sendLogList(this, guild, LogEvents.STICKER_CREATE, added, sticker => info(t("logs.titles.stickerCreated"), Colors.green, sticker), t("logs.titles.stickerCreatedBlame"), AuditLogActionTypes.STICKER_CREATE);
    await sendLogList(this, guild, LogEvents.STICKER_DELETE, removed, sticker => info(t("logs.titles.stickerDeleted"), Colors.red, sticker), t("logs.titles.stickerDeletedBlame"), AuditLogActionTypes.STICKER_DELETE);
    await sendLogList(this, guild, LogEvents.STICKER_UPDATE, updated.map(([sticker, old]) => ({ id: sticker.id, sticker, old })), ({ sticker, old }) => {
        const log = new UpdateLog(t("logs.titles.stickerUpdated"), t("logs.nouns.sticker"), `${t("logs.labels.sticker")}: **${sticker.name}** (${sticker.id})`);
        log.change(t("logs.fields.description"), old.description ?? t("logs.values.none"), sticker.description ?? t("logs.values.none"), true);
        log.change(t("logs.fields.name"), old.name, sticker.name, true);
        log.change(t("logs.fields.tags"), old.tags, sticker.tags, true);
        return log.embeds;
    }, t("logs.titles.stickerUpdatedBlame"), AuditLogActionTypes.STICKER_UPDATE);
});
