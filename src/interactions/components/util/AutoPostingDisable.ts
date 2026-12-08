import AutoPostingEntry, { AutoPostingStatus } from "../../../db/Models/AutoPostingEntry.ts";
import { t } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { PermissionsByName } from "../../../util/Names.ts";
import { audit } from "../../../util/StaffAudit.ts";
import { describeEntry, getEntry } from "../../applicationCommands/util/autoposting.ts";

export default defineComponent<ValidLocation.GUILD, { entry: string }>({
    command: "autoposting",
    action: "disable",
    location: ValidLocation.GUILD,
    async handle(interaction, { entry: id }) {
        if (!interaction.member.permissions.has("MANAGE_GUILD")) {
            await interaction.editParent(replaceContent({ content: t("common.needPermission", PermissionsByName.MANAGE_GUILD) }));
            return;
        }
        if (id === "all") {
            const entries = await AutoPostingEntry.getAll(interaction.guildID, "enabled");
            for (const entry of entries) await entry.disable(AutoPostingStatus.DISABLED);
            await audit(this, interaction, { type: "autoposting-disabled-all", count: entries.length });
            await interaction.editParent(replaceContent({ content: t("commands.autoposting.disabledAll", entries.length) }));
            return;
        }
        const entry = await getEntry(interaction.guildID, id);
        if (entry === null) {
            await interaction.editParent(replaceContent({ content: t("commands.autoposting.gone") }));
            return;
        }
        if (entry.status !== AutoPostingStatus.ENABLED) {
            await interaction.editParent(replaceContent({ content: t("commands.autoposting.alreadyDisabled") }));
            return;
        }
        await entry.disable(AutoPostingStatus.DISABLED);
        await audit(this, interaction, { type: "autoposting-disabled", post: entry.type, time: entry.time, channel: entry.channelID });
        await interaction.editParent(replaceContent({ content: t("commands.autoposting.disabledOne", describeEntry(entry)) }));
    },
});
