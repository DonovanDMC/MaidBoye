import LogEvent from "../../../db/Models/LogEvent.ts";
import { t } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { PermissionsByName } from "../../../util/Names.ts";
import { audit } from "../../../util/StaffAudit.ts";
import { eventName } from "../../applicationCommands/util/logging.ts";

export default defineComponent<ValidLocation.GUILD, { entry: string }>({
    command: "logging",
    action: "remove",
    location: ValidLocation.GUILD,
    async handle(interaction, { entry: id }) {
        if (!interaction.member.permissions.has("MANAGE_GUILD")) {
            await interaction.editParent(replaceContent({ content: t("common.needPermission", PermissionsByName.MANAGE_GUILD) }));
            return;
        }
        const entry = await LogEvent.getForGuild(interaction.guildID, id);
        if (entry === null) {
            await interaction.editParent(replaceContent({ content: t("commands.logging.gone") }));
            return;
        }
        await entry.delete(this);
        await audit(this, interaction, { type: "logging-removed", event: entry.event, channel: entry.channelID });
        await interaction.editParent(replaceContent({ content: t("commands.logging.removed", eventName(entry.event), entry.channelID) }));
    },
});
