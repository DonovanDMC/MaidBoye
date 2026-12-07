import { ApplicationCommandOptionTypes } from "oceanic.js";

import Command, { UserCommand, ValidLocation } from "../../../../src/util/cmd/Command.ts";

export default new Command(import.meta.url, "hug")
    .setDescription("Hug someone")
    .setValidLocation(ValidLocation.GUILD)
    .setDefaultMemberPermissions("SEND_MESSAGES")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setDescription("Who to hug").setRequired())
    .setOptionsParser(interaction => ({ user: interaction.data.options.getUser("user", true) }))
    .setExecutor(async function (interaction, { user }) {
        await interaction.reply({ content: `<@${interaction.user.id}> hugs <@${user.id}>` });
    });

export const userCommand = new UserCommand(import.meta.url, "hug");
