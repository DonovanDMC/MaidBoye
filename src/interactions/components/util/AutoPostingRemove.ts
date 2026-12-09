import { t } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { PermissionsByName } from "../../../util/Names.ts";
import { audit } from "../../../util/StaffAudit.ts";
import { describeEntry, getEntry } from "../../applicationCommands/util/autoposting.ts";

export default defineComponent<ValidLocation.GUILD, { entry: string }>({
    command: "autoposting",
    action: "remove",
    location: ValidLocation.GUILD,
    async handle(interaction, { entry: id }) {
        if (!interaction.member.permissions.has("MANAGE_GUILD")) {
            await interaction.editParent(replaceContent({ content: t("common.needPermission", PermissionsByName.MANAGE_GUILD) }));
            return;
        }
        const entry = await getEntry(interaction.guildID, id);
        if (entry === null) {
            await interaction.editParent(replaceContent({ content: t("commands.autoposting.gone") }));
            return;
        }
        await entry.delete(this);
        await audit(this, interaction, { type: "autoposting-removed", post: entry.type, time: entry.time, channel: entry.channelID });
        await interaction.editParent(replaceContent({ content: t("commands.autoposting.removedEntry", describeEntry(entry)) }));
    },
});
