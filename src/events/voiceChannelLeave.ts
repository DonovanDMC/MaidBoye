import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLog } from "../util/Logging.ts";

export default defineEvent("voiceChannelLeave", async function voiceChannelLeaveEvent(member, channel) {
    if (channel === null) return;
    await sendLog(this, member.guildID, LogEvents.VOICE_LEAVE, () => ({
        embeds: makeEmbed(true).setTitle(t("logs.titles.voiceChannelLeft")).setColor(Colors.red).addField(t("logs.titles.info"), [`${t("logs.labels.channel")}: <#${channel.id}>`, `${t("logs.labels.member")}: **${member.tag}** (<@${member.id}>)`].join("\n"), false).toJSON(true),
    }));
});
