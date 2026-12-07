import { MessageFlags } from "oceanic.js";

import Config from "../../../config/Config.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";

export default defineComponent({
    command: "eval",
    action: "trash",
    async handle(interaction) {
        if (!Config.developers.includes(interaction.user.id)) {
            await interaction.reply({ content: "H-hey! You are not allowed to use that..", flags: MessageFlags.EPHEMERAL });
            return;
        }
        await interaction.message.delete();
        await interaction.reply({ content: "Deleted the response message.", flags: MessageFlags.EPHEMERAL });
    },
});
