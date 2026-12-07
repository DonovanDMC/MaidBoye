import GuildConfig from "../../../db/Models/GuildConfig.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineModal } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { clearPending, savePending, welcomePreview } from "../../../util/WelcomeEditor.ts";

export default defineModal<ValidLocation.GUILD, { uuid?: string | null }>({
    command: "welcome",
    action: "message",
    location: ValidLocation.GUILD,
    async handle(interaction, values, { uuid }) {
        const join = values.joinMessage ?? "", leave = values.leaveMessage ?? "";
        if (uuid) await clearPending(interaction.guildID, uuid);
        const id = await savePending(interaction.guildID, join, leave);
        await interaction.editParent(replaceContent(welcomePreview(await GuildConfig.get(interaction.guildID), interaction.member, id, join, leave)));
    },
});
