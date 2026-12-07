import { ApplicationCommandOptionTypes } from "oceanic.js";

import Command from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";

export default new Command(import.meta.url, "whosagoodboi")
    .setDescription("Who's a good boi?!?")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setDescription("The user to depict as a good boi"))
    .setOptionsParser(interaction => ({ user: interaction.data.options.getUserOption("user")?.value ?? null }))
    .setExecutor(async function (interaction, { user }) {
        let description = "You are! You're a good boi!";
        if (user === this.user.id) description = "N-no! I am NOT a good boi.. nwn";
        else if (user !== null) description = `<@${user}> is a good boi!`;
        await interaction.reply({ embeds: makeEmbed(true, interaction.user).setTitle("Who's A Good Boi?!?").setDescription(description).toJSON(true) });
    });
