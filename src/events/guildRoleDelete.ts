import { AuditLogActionTypes, Role } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLogEmbed } from "../util/Logging.ts";
import { roleInfo } from "../util/LogInfo.ts";

import type { EmbedBuilder } from "@oceanicjs/builders";

export default defineEvent("guildRoleDelete", async function guildRoleDeleteEvent(role, guild) {
    await sendLogEmbed(this, guild, LogEvents.ROLE_DELETE, async (): Promise<EmbedBuilder> => makeEmbed(true).setTitle(t("logs.titles.roleDeleted")).setColor(Colors.red)
        .addField(t("logs.titles.roleInfo"), role instanceof Role ? await roleInfo(this, role) : `${t("logs.labels.roleId")}: \`${role.id}\`\n${t("logs.noMoreInfo")}`, false),
    AuditLogActionTypes.ROLE_DELETE, entry => entry.targetID === role.id);
});
