import AutoPostingEntry from "../../../db/Models/AutoPostingEntry.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { PermissionsByName } from "../../../util/Names.ts";
import { describeEntry, enableError, getEntry } from "../../applicationCommands/util/autoposting.ts";

export default defineComponent<ValidLocation.GUILD, { entry: string }>({
    command: "autoposting",
    action: "enable",
    location: ValidLocation.GUILD,
    async handle(interaction, { entry: id }) {
        if (!interaction.member.permissions.has("MANAGE_GUILD")) {
            await interaction.editParent(replaceContent({ content: `H-hey! You need the **${PermissionsByName.MANAGE_GUILD}** permission..` }));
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
            await interaction.editParent(replaceContent({ content: `Enabled **${enabled}** autoposting entries.${skipped === 0 ? "" : `\n**${skipped}** ${skipped === 1 ? "entry" : "entries"} couldn't be enabled, enable them one at a time to see why.`}` }));
            return;
        }
        const entry = await getEntry(interaction.guildID, id);
        if (entry === null) {
            await interaction.editParent(replaceContent({ content: "H-hey! That entry doesn't exist anymore.." }));
            return;
        }
        const error = await enableError(this, entry);
        if (error !== null) {
            await interaction.editParent(replaceContent({ content: error }));
            return;
        }
        await entry.enable();
        await interaction.editParent(replaceContent({ content: `Enabled autoposting of ${describeEntry(entry)}.` }));
    },
});
