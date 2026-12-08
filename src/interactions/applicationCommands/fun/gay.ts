import { ApplicationCommandOptionTypes } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import ImageGen from "../../../util/req/ImageGen.ts";

export default new Command(import.meta.url, "gay")
    .setCooldown(3e3)
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user"))
    .setOptionsParser(interaction => ({ user: interaction.data.options.getUser("user") ?? interaction.user }))
    .setAck("ephemeral-user")
    .setExecutor(async function (interaction, { user }) {
        const img = await ImageGen.gay(user.avatarURL());
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user).setTitle(t("commands.gay.title", user.username)).setImage("attachment://gay.png").toJSON(true),
            files: [{ contents: img.file, name: "gay.png" }],
        });
    });
