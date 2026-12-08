import { AuditLogActionTypes, type EmbedOptions, Guild, type GuildEmoji } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { compareLists, sendLogList, UpdateLog } from "../util/Logging.ts";
import { yesNo } from "../util/LogInfo.ts";

const mention = (emoji: GuildEmoji): string => `<${emoji.animated ? "a" : ""}:${emoji.name}:${emoji.id}>`;

function info(title: string, color: number, emoji: GuildEmoji): Array<EmbedOptions> {
    return [makeEmbed(true).setTitle(title).setColor(color)
        .addField(t("logs.titles.emojiInfo"), [
            `${t("logs.labels.emoji")}: ${mention(emoji)}`,
            `${t("logs.labels.name")}: **${emoji.name}**`,
            `${t("logs.labels.id")}: **${emoji.id}**`,
            `${t("logs.labels.animated")}: **${yesNo(emoji.animated)}**`,
            `${t("logs.labels.managed")}: **${yesNo(emoji.managed)}**`,
            `${t("logs.labels.roleRequirement")}: ${emoji.roles.length !== 0 ? emoji.roles.map(role => `<@&${role}>`).join(", ") : t("logs.values.noRequirements")}`,
        ].join("\n"), false)
        .setImage(`https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? "gif" : "png"}`)
        .toJSON()];
}

export default defineEvent("guildEmojisUpdate", async function guildEmojisUpdateEvent(guild, emojis, oldEmojis) {
    if (oldEmojis === null) return;
    const { added, removed, updated } = compareLists(emojis, oldEmojis);
    await sendLogList(this, guild, LogEvents.EMOJI_CREATE, added, emoji => info(t("logs.titles.emojiCreated"), Colors.green, emoji), t("logs.titles.emojiCreatedBlame"), AuditLogActionTypes.EMOJI_CREATE);
    await sendLogList(this, guild, LogEvents.EMOJI_DELETE, removed, emoji => info(t("logs.titles.emojiDeleted"), Colors.red, emoji), t("logs.titles.emojiDeletedBlame"), AuditLogActionTypes.EMOJI_DELETE);
    const roleName = (id: string): string => (guild instanceof Guild ? guild.roles.get(id)?.name : undefined) ?? id;
    await sendLogList(this, guild, LogEvents.EMOJI_UPDATE, updated.map(([emoji, old]) => ({ id: emoji.id, emoji, old })), ({ emoji, old }) => {
        const log = new UpdateLog(t("logs.titles.emojiUpdated"), t("logs.nouns.emoji"), `${t("logs.labels.emoji")}: ${mention(emoji)}`);
        log.change(t("logs.fields.name"), old.name, emoji.name, true);
        const now = emoji.roles, before = old.roles;
        log.diff(t("logs.emoji.roles"), now.filter(role => !before.includes(role)).map(roleName), before.filter(role => !now.includes(role)).map(roleName));
        return log.embeds;
    }, t("logs.titles.emojiUpdatedBlame"), AuditLogActionTypes.EMOJI_UPDATE);
});
