import { AuditLogActionTypes, Role } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLogEmbed } from "../util/Logging.ts";
import { roleInfo } from "../util/LogInfo.ts";

import type { EmbedBuilder } from "@oceanicjs/builders";

export default defineEvent("guildRoleDelete", async function guildRoleDeleteEvent(role, guild) {
    await sendLogEmbed(this, guild, LogEvents.ROLE_DELETE, async (): Promise<EmbedBuilder> => makeEmbed(true).setTitle("Role Deleted").setColor(Colors.red)
        .addField("Role Info", role instanceof Role ? await roleInfo(this, role) : `Role ID: \`${role.id}\`\nNo other information is known.`, false),
    AuditLogActionTypes.ROLE_DELETE, entry => entry.targetID === role.id);
});
