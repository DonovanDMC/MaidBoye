import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { prntscMessage } from "../../applicationCommands/fun/prntsc.ts";

export default defineComponent({
    command: "prntsc",
    action: "new",
    async handle(interaction) {
        await interaction.deferUpdate();
        await interaction.editOriginal(await prntscMessage(interaction.user));
    },
});
