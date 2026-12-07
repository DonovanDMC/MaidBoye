import { LogEvents } from "../db/Models/LogEvent.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLog } from "../util/Logging.ts";

// switching isn't a join or leave to oceanic
export default defineEvent("voiceChannelSwitch", async function voiceChannelSwitchEvent(member, channel, oldChannel) {
    await sendLog(this, member.guildID, LogEvents.VOICE_JOIN, () => ({
        embeds: makeEmbed(true).setTitle("Voice Channel Switched").setColor(Colors.gold)
            .addField("Info", [`From: ${oldChannel ? `<#${oldChannel.id}>` : "**Unknown**"}`, `To: <#${channel.id}>`, `Member: **${member.tag}** (<@${member.id}>)`].join("\n"), false)
            .toJSON(true),
    }));
});
