import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { clearPending } from "../../../util/WelcomeEditor.ts";
import { welcomeEditor } from "../../applicationCommands/util/welcome.ts";

export default defineComponent<ValidLocation.GUILD, { uuid?: string | null }>({
    command: "welcome",
    action: "show-variables",
    location: ValidLocation.GUILD,
    async handle(interaction, { uuid }) {
        if (uuid) await clearPending(interaction.guildID, uuid);
        await interaction.editParent(replaceContent(await welcomeEditor(interaction.member)));
    },
});
