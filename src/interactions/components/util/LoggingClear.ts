import LogEvent from "../../../db/Models/LogEvent.ts";
import { t } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { PermissionsByName } from "../../../util/Names.ts";
import { audit } from "../../../util/StaffAudit.ts";

export default defineComponent<ValidLocation.GUILD, { channel: string | null }>({
    command: "logging",
    action: "clear",
    location: ValidLocation.GUILD,
    async handle(interaction, { channel }) {
        if (!interaction.member.permissions.has("MANAGE_GUILD")) {
            await interaction.editParent(replaceContent({ content: t("common.needPermission", PermissionsByName.MANAGE_GUILD) }));
            return;
        }
        const entries = (await LogEvent.getAll(interaction.guildID)).filter(entry => channel === null || entry.channelID === channel);
        for (const entry of entries) await entry.delete(this);
        await audit(this, interaction, { type: "logging-cleared", count: entries.length, channel });
        await interaction.editParent(replaceContent({ content: t("commands.logging.cleared", entries.length, channel) }));
    },
});
