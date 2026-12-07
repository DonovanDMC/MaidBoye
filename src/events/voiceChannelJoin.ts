import { LogEvents } from "../db/Models/LogEvent.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLog } from "../util/Logging.ts";

export default defineEvent("voiceChannelJoin", async function voiceChannelJoinEvent(member, channel) {
    await sendLog(this, member.guildID, LogEvents.VOICE_JOIN, () => ({
        embeds: makeEmbed(true).setTitle("Voice Channel Joined").setColor(Colors.green).addField("Info", [`Channel: <#${channel.id}>`, `Member: **${member.tag}** (<@${member.id}>)`].join("\n"), false).toJSON(true),
    }));
});
