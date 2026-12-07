import { defineComponent } from "../../../util/interactions/Handlers.ts";

export default defineComponent({
    command: null,
    action: "exit",
    async handle(interaction) {
        await interaction.editParent({ components: [] });
    },
});
