import { ApplicationCommandOptionTypes } from "oceanic.js";

import Command from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import ImageGen from "../../../util/req/ImageGen.ts";

export default new Command(import.meta.url, "gay")
    .setDescription("Gayify someone")
    .setCooldown(3e3)
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setDescription("The user to gayify"))
    .setOptionsParser(interaction => ({ user: interaction.data.options.getUser("user") ?? interaction.user }))
    .setAck("ephemeral-user")
    .setExecutor(async function (interaction, { user }) {
        const img = await ImageGen.gay(user.avatarURL());
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user).setTitle(`${user.username} Is Gay`).setImage("attachment://gay.png").toJSON(true),
            files: [{ contents: img.file, name: "gay.png" }],
        });
    });
