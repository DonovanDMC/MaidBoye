import { type Message, MessageFlags } from "oceanic.js";

import { MessageCommand, ValidLocation } from "../../../util/cmd/Command.ts";

export const messageCommand = new MessageCommand(import.meta.url, "Unsuppress Embeds")
    .setPermissions("user", "MANAGE_MESSAGES")
    .setPermissions("bot", "MANAGE_MESSAGES")
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setExecutor(async function (interaction) {
        const message = interaction.data.target as Message;
        if ((message.flags & MessageFlags.SUPPRESS_EMBEDS) === 0) {
            await interaction.reply({ content: "This message does not have embeds suppressed." });
            return;
        }
        await message.edit({ flags: message.flags & ~MessageFlags.SUPPRESS_EMBEDS });
        await interaction.reply({ content: "Embeds have been unsuppressed." });
    });
