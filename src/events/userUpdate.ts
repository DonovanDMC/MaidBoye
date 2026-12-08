import { type EmbedOptions, UserFlags } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { getFlags } from "../util/Bits.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLog } from "../util/Logging.ts";
import { userFlagName } from "../util/Names.ts";

export default defineEvent("userUpdate", async function userUpdateEvent(user, oldUser) {
    if (oldUser === null) return;
    const embeds: Array<EmbedOptions> = [];
    const embed = (text: string): ReturnType<typeof makeEmbed> => makeEmbed(true).setTitle(t("logs.titles.userUpdated")).setColor(Colors.gold).setDescription([`${t("logs.labels.user")}: **${user.tag}** (<@${user.id}>)`, text]);
    if (user.avatar !== oldUser.avatar) embeds.push(embed(t("logs.user.avatar")).setImage(user.avatarURL()).toJSON());
    if (user.username !== oldUser.username) embeds.push(embed(t("logs.user.username")).addField(t("logs.titles.oldUsername"), oldUser.username, true).addField(t("logs.titles.newUsername"), user.username, true).toJSON());
    if (user.globalName !== oldUser.globalName) embeds.push(embed(t("logs.user.displayName")).addField(t("logs.titles.oldDisplayName"), oldUser.globalName ?? t("logs.values.noneBracket"), true).addField(t("logs.titles.newDisplayName"), user.globalName ?? t("logs.values.noneBracket"), true).toJSON());
    const before = getFlags(UserFlags, oldUser.publicFlags), after = getFlags(UserFlags, user.publicFlags);
    const added = after.filter(flag => !before.includes(flag)), removed = before.filter(flag => !after.includes(flag));
    if (added.length !== 0 || removed.length !== 0) {
        embeds.push(embed([t("logs.user.badges"), "", "```diff", ...added.map(flag => `+ ${userFlagName(flag)}`), ...removed.map(flag => `- ${userFlagName(flag)}`), "```"].join("\n")).toJSON());
    }
    if (embeds.length === 0) return;
    for (const guild of this.guilds.filter(g => g.members.has(user.id))) await sendLog(this, guild.id, LogEvents.USER_UPDATE, () => ({ embeds }));
});
