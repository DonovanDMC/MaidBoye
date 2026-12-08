import { AuditLogActionTypes } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLogEmbed } from "../util/Logging.ts";
import { roleInfo } from "../util/LogInfo.ts";

import type { EmbedBuilder } from "@oceanicjs/builders";

export default defineEvent("guildRoleCreate", async function guildRoleCreateEvent(role) {
    await sendLogEmbed(this, role.guild, LogEvents.ROLE_CREATE, async (): Promise<EmbedBuilder> => makeEmbed(true).setTitle(t("logs.titles.roleCreated")).setColor(Colors.green).addField(t("logs.titles.roleInfo"), await roleInfo(this, role), false),
        AuditLogActionTypes.ROLE_CREATE, entry => entry.targetID === role.id);
});
