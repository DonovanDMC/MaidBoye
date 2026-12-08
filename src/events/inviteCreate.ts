import { AuditLogActionTypes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { addBlame, findAuditLogEntry, hasChange } from "../util/AuditLog.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { inviteInfo } from "../util/InviteInfo.ts";
import { trackCreate } from "../util/InviteTracker.ts";
import { sendLog } from "../util/Logging.ts";

export default defineEvent("inviteCreate", async function inviteCreateEvent(invite) {
    const guild = invite.guildID;
    if (guild === null) return;
    await trackCreate(guild, invite.code);
    await sendLog(this, guild, LogEvents.INVITE_CREATE, async () => {
        const embed = makeEmbed(true).setTitle(t("logs.titles.inviteCreated")).setColor(Colors.green).addField(t("logs.titles.inviteInfo"), inviteInfo(invite), false);
        addBlame(embed, await findAuditLogEntry(this.guilds.get(guild), AuditLogActionTypes.INVITE_CREATE, entry => hasChange(entry, "code", invite.code)));
        return { embeds: embed.toJSON(true) };
    });
});
