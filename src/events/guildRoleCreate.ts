import { AuditLogActionTypes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLogEmbed } from "../util/Logging.ts";
import { roleInfo } from "../util/LogInfo.ts";

import type { EmbedBuilder } from "@oceanicjs/builders";

export default defineEvent("guildRoleCreate", async function guildRoleCreateEvent(role) {
    await sendLogEmbed(this, role.guild, LogEvents.ROLE_CREATE, async (): Promise<EmbedBuilder> => makeEmbed(true).setTitle("Role Created").setColor(Colors.green).addField("Role Info", await roleInfo(this, role), false),
        AuditLogActionTypes.ROLE_CREATE, entry => entry.targetID === role.id);
});
