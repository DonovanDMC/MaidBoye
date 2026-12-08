import { type Message, MessageFlags } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import { MessageCommand, ValidLocation } from "../../../util/cmd/Command.ts";

export const messageCommand = new MessageCommand(import.meta.url, t("commands.reembed.messageCommand"))
    .setPermissions("user", "MANAGE_MESSAGES")
    .setPermissions("bot", "MANAGE_MESSAGES")
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setExecutor(async function (interaction) {
        const message = interaction.data.target as Message;
        if ((message.flags & MessageFlags.SUPPRESS_EMBEDS) === 0) {
            await interaction.reply({ content: t("commands.reembed.notSuppressed") });
            return;
        }
        await message.edit({ flags: message.flags & ~MessageFlags.SUPPRESS_EMBEDS });
        await interaction.reply({ content: t("commands.reembed.done") });
    });
