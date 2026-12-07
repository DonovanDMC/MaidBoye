import { defineComponent } from "../../../util/interactions/Handlers.ts";

export default defineComponent({
    command: null,
    action: "partial-exit",
    async handle(interaction) {
        await interaction.editParent({ components: interaction.message.components.slice(0, -1) });
    },
});
