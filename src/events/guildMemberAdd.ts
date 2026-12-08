import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { trackJoin } from "../util/InviteTracker.ts";
import { sendLog } from "../util/Logging.ts";
import { memberInfo } from "../util/MemberInfo.ts";
import { sendWelcome } from "../util/Welcome.ts";

export default defineEvent("guildMemberAdd", async function guildMemberAddEvent(member) {
    await sendWelcome(this, member, "join");
    await trackJoin(this, member);
    await sendLog(this, member.guildID, LogEvents.MEMBER_ADD, () => ({
        embeds: makeEmbed(true).setTitle(t("logs.titles.memberJoined")).setColor(Colors.green).addField(t("logs.titles.memberInfo"), memberInfo(member), false).toJSON(true),
    }));
});
