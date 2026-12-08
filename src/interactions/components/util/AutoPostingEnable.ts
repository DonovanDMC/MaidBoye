import AutoPostingEntry from "../../../db/Models/AutoPostingEntry.ts";
import { t } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { PermissionsByName } from "../../../util/Names.ts";
import { audit } from "../../../util/StaffAudit.ts";
import { describeEntry, enableError, getEntry } from "../../applicationCommands/util/autoposting.ts";

export default defineComponent<ValidLocation.GUILD, { entry: string }>({
    command: "autoposting",
    action: "enable",
    location: ValidLocation.GUILD,
    async handle(interaction, { entry: id }) {
        if (!interaction.member.permissions.has("MANAGE_GUILD")) {
            await interaction.editParent(replaceContent({ content: t("common.needPermission", PermissionsByName.MANAGE_GUILD) }));
            return;
        }
        if (id === "all") {
            let enabled = 0, skipped = 0;
            for (const entry of await AutoPostingEntry.getAll(interaction.guildID, "disabled")) {
                if (await enableError(this, entry) === null) {
                    await entry.enable();
                    enabled++;
                } else {
                    skipped++;
                }
            }
            if (enabled !== 0) await audit(this, interaction, { type: "autoposting-enabled-all", count: enabled });
            await interaction.editParent(replaceContent({ content: t("commands.autoposting.enabledAll", enabled, skipped) }));
            return;
        }
        const entry = await getEntry(interaction.guildID, id);
        if (entry === null) {
            await interaction.editParent(replaceContent({ content: t("commands.autoposting.gone") }));
            return;
        }
        const error = await enableError(this, entry);
        if (error !== null) {
            await interaction.editParent(replaceContent({ content: error }));
            return;
        }
        await entry.enable();
        await audit(this, interaction, { type: "autoposting-enabled", post: entry.type, time: entry.time, channel: entry.channelID });
        await interaction.editParent(replaceContent({ content: t("commands.autoposting.enabledOne", describeEntry(entry)) }));
    },
});
