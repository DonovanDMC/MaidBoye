import { LogEvents } from "../db/Models/LogEvent.ts";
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
        embeds: makeEmbed(true).setTitle("Member Joined").setColor(Colors.green).addField("Member Info", memberInfo(member), false).toJSON(true),
    }));
});
