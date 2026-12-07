import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { dadjoke } from "../../applicationCommands/fun/dadjoke.ts";

export default defineComponent({
    command: "dadjoke",
    action: "new",
    async handle(interaction) {
        await interaction.editParent(await dadjoke(interaction.user));
    },
});
