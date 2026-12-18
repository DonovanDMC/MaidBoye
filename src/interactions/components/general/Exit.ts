import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { isV2, stripInteractive } from "../../../util/Messages.ts";

export default defineComponent({
    command: null,
    action: "exit",
    async handle(interaction) {
        // a v2 message can't be left empty
        await interaction.editParent({ components: isV2(interaction.message) ? stripInteractive(interaction.message.components) : [] });
    },
});
