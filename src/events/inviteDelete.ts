import { AuditLogActionTypes, Invite } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { addBlame, findAuditLogEntry, hasChange } from "../util/AuditLog.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { inviteInfo } from "../util/InviteInfo.ts";
import { trackDelete } from "../util/InviteTracker.ts";
import { sendLog } from "../util/Logging.ts";

export default defineEvent("inviteDelete", async function inviteDeleteEvent(invite) {
    const guild = invite instanceof Invite ? invite.guildID : invite.guild?.id ?? null;
    if (!guild) return;
    await trackDelete(guild, invite.code);
    await sendLog(this, guild, LogEvents.INVITE_DELETE, async () => {
        const info = invite instanceof Invite ? invite : { channelID: invite.channel?.id ?? null, code: invite.code };
        const embed = makeEmbed(true).setTitle(t("logs.titles.inviteDeleted")).setColor(Colors.red).addField(t("logs.titles.inviteInfo"), inviteInfo(info), false);
        addBlame(embed, await findAuditLogEntry(this.guilds.get(guild), AuditLogActionTypes.INVITE_DELETE, entry => hasChange(entry, "code", invite.code)));
        return { embeds: embed.toJSON(true) };
    });
});
