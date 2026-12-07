import AutoPostingEntry, { AutoPostingStatus } from "../../../db/Models/AutoPostingEntry.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { PermissionsByName } from "../../../util/Names.ts";
import { describeEntry, getEntry } from "../../applicationCommands/util/autoposting.ts";

export default defineComponent<ValidLocation.GUILD, { entry: string }>({
    command: "autoposting",
    action: "disable",
    location: ValidLocation.GUILD,
    async handle(interaction, { entry: id }) {
        if (!interaction.member.permissions.has("MANAGE_GUILD")) {
            await interaction.editParent(replaceContent({ content: `H-hey! You need the **${PermissionsByName.MANAGE_GUILD}** permission..` }));
            return;
        }
        if (id === "all") {
            const entries = await AutoPostingEntry.getAll(interaction.guildID, "enabled");
            for (const entry of entries) await entry.disable(AutoPostingStatus.DISABLED);
            await interaction.editParent(replaceContent({ content: `Disabled **${entries.length}** autoposting entries.` }));
            return;
        }
        const entry = await getEntry(interaction.guildID, id);
        if (entry === null) {
            await interaction.editParent(replaceContent({ content: "H-hey! That entry doesn't exist anymore.." }));
            return;
        }
        if (entry.status !== AutoPostingStatus.ENABLED) {
            await interaction.editParent(replaceContent({ content: "H-hey! That entry is already disabled.." }));
            return;
        }
        await entry.disable(AutoPostingStatus.DISABLED);
        await interaction.editParent(replaceContent({ content: `Disabled autoposting of ${describeEntry(entry)}.` }));
    },
});
