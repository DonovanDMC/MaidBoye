import { type EmbedOptions, UserFlags } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { getFlags } from "../util/Bits.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLog } from "../util/Logging.ts";
import { userFlagName } from "../util/Names.ts";

export default defineEvent("userUpdate", async function userUpdateEvent(user, oldUser) {
    if (oldUser === null) return;
    const embeds: Array<EmbedOptions> = [];
    const embed = (text: string): ReturnType<typeof makeEmbed> => makeEmbed(true).setTitle("User Updated").setColor(Colors.gold).setDescription([`User: **${user.tag}** (<@${user.id}>)`, text]);
    if (user.avatar !== oldUser.avatar) embeds.push(embed("This user's avatar was updated.").setImage(user.avatarURL()).toJSON());
    if (user.username !== oldUser.username) embeds.push(embed("This user's username was updated.").addField("Old Username", oldUser.username, true).addField("New Username", user.username, true).toJSON());
    if (user.globalName !== oldUser.globalName) embeds.push(embed("This user's display name was updated.").addField("Old Display Name", oldUser.globalName ?? "[NONE]", true).addField("New Display Name", user.globalName ?? "[NONE]", true).toJSON());
    const before = getFlags(UserFlags, oldUser.publicFlags), after = getFlags(UserFlags, user.publicFlags);
    const added = after.filter(flag => !before.includes(flag)), removed = before.filter(flag => !after.includes(flag));
    if (added.length !== 0 || removed.length !== 0) {
        embeds.push(embed(["This user's badges were updated.", "", "```diff", ...added.map(flag => `+ ${userFlagName(flag)}`), ...removed.map(flag => `- ${userFlagName(flag)}`), "```"].join("\n")).toJSON());
    }
    if (embeds.length === 0) return;
    for (const guild of this.guilds.filter(g => g.members.has(user.id))) await sendLog(this, guild.id, LogEvents.USER_UPDATE, () => ({ embeds }));
});
