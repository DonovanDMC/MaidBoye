import { MessageFlags } from "oceanic.js";

import Config from "../../../config/Config.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";

import type { ValidLocation } from "../../../util/cmd/Command.ts";

export default defineComponent<ValidLocation.BOTH, { message: string }>({
    command: "eval",
    action: "both",
    async handle(interaction, { message }) {
        if (!Config.developers.includes(interaction.user.id)) {
            await interaction.reply({ content: "H-hey! You are not allowed to use that..", flags: MessageFlags.EPHEMERAL });
            return;
        }
        const deleted = await this.rest.channels.deleteMessage(interaction.channelID, message).then(() => true, () => false);
        await interaction.message.delete();
        await interaction.reply({ content: deleted ? "Deleted both messages." : "Deleted the response message, but I couldn't delete the invocation message..", flags: MessageFlags.EPHEMERAL });
    },
});
