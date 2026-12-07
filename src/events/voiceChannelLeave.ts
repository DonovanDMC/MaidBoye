import { LogEvents } from "../db/Models/LogEvent.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLog } from "../util/Logging.ts";

export default defineEvent("voiceChannelLeave", async function voiceChannelLeaveEvent(member, channel) {
    if (channel === null) return;
    await sendLog(this, member.guildID, LogEvents.VOICE_LEAVE, () => ({
        embeds: makeEmbed(true).setTitle("Voice Channel Left").setColor(Colors.red).addField("Info", [`Channel: <#${channel.id}>`, `Member: **${member.tag}** (<@${member.id}>)`].join("\n"), false).toJSON(true),
    }));
});
