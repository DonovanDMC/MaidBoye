import { AuditLogActionTypes, type EmbedOptions, Guild, type GuildEmoji } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { compareLists, sendLogList, UpdateLog } from "../util/Logging.ts";
import { yesNo } from "../util/LogInfo.ts";

const mention = (emoji: GuildEmoji): string => `<${emoji.animated ? "a" : ""}:${emoji.name}:${emoji.id}>`;

function info(title: string, color: number, emoji: GuildEmoji): Array<EmbedOptions> {
    return [makeEmbed(true).setTitle(title).setColor(color)
        .addField("Emoji Info", [
            `Emoji: ${mention(emoji)}`,
            `Name: **${emoji.name}**`,
            `ID: **${emoji.id}**`,
            `Animated: **${yesNo(emoji.animated)}**`,
            `Managed: **${yesNo(emoji.managed)}**`,
            `Role Requirement: ${emoji.roles.length !== 0 ? emoji.roles.map(role => `<@&${role}>`).join(", ") : "**No Requirements**"}`,
        ].join("\n"), false)
        .setImage(`https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? "gif" : "png"}`)
        .toJSON()];
}

export default defineEvent("guildEmojisUpdate", async function guildEmojisUpdateEvent(guild, emojis, oldEmojis) {
    if (oldEmojis === null) return;
    const { added, removed, updated } = compareLists(emojis, oldEmojis);
    await sendLogList(this, guild, LogEvents.EMOJI_CREATE, added, emoji => info("Emoji Created", Colors.green, emoji), "Emoji Created: Blame", AuditLogActionTypes.EMOJI_CREATE);
    await sendLogList(this, guild, LogEvents.EMOJI_DELETE, removed, emoji => info("Emoji Deleted", Colors.red, emoji), "Emoji Deleted: Blame", AuditLogActionTypes.EMOJI_DELETE);
    const roleName = (id: string): string => (guild instanceof Guild ? guild.roles.get(id)?.name : undefined) ?? id;
    await sendLogList(this, guild, LogEvents.EMOJI_UPDATE, updated.map(([emoji, old]) => ({ id: emoji.id, emoji, old })), ({ emoji, old }) => {
        const log = new UpdateLog("Emoji Updated", "emoji", `Emoji: ${mention(emoji)}`);
        log.change("name", old.name, emoji.name, true);
        const now = emoji.roles, before = old.roles;
        log.diff("This emoji's role requirements were updated.", now.filter(role => !before.includes(role)).map(roleName), before.filter(role => !now.includes(role)).map(roleName));
        return log.embeds;
    }, "Emoji Updated: Blame", AuditLogActionTypes.EMOJI_UPDATE);
});
