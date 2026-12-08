import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLog } from "../util/Logging.ts";

// switching isn't a join or leave to oceanic
export default defineEvent("voiceChannelSwitch", async function voiceChannelSwitchEvent(member, channel, oldChannel) {
    await sendLog(this, member.guildID, LogEvents.VOICE_JOIN, () => ({
        embeds: makeEmbed(true).setTitle(t("logs.titles.voiceChannelSwitched")).setColor(Colors.gold)
            .addField(t("logs.titles.info"), [`${t("logs.labels.from")}: ${oldChannel ? `<#${oldChannel.id}>` : t("logs.values.unknownBold")}`, `${t("logs.labels.to")}: <#${channel.id}>`, `${t("logs.labels.member")}: **${member.tag}** (<@${member.id}>)`].join("\n"), false)
            .toJSON(true),
    }));
});
