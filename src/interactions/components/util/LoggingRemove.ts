import LogEvent from "../../../db/Models/LogEvent.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { PermissionsByName } from "../../../util/Names.ts";
import { eventName } from "../../applicationCommands/util/logging.ts";

export default defineComponent<ValidLocation.GUILD, { entry: string }>({
    command: "logging",
    action: "remove",
    location: ValidLocation.GUILD,
    async handle(interaction, { entry: id }) {
        if (!interaction.member.permissions.has("MANAGE_GUILD")) {
            await interaction.editParent(replaceContent({ content: `H-hey! You need the **${PermissionsByName.MANAGE_GUILD}** permission..` }));
            return;
        }
        const entry = await LogEvent.getForGuild(interaction.guildID, id);
        if (entry === null) {
            await interaction.editParent(replaceContent({ content: "H-hey! That entry doesn't exist anymore.." }));
            return;
        }
        await entry.delete();
        await interaction.editParent(replaceContent({ content: `Removed logging of **${eventName(entry.event)}** in <#${entry.channelID}>.` }));
    },
});
