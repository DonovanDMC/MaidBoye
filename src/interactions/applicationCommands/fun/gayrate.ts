import { ApplicationCommandOptionTypes } from "oceanic.js";

import Config from "../../../config/Config.ts";
import { t } from "../../../i18n/index.ts";
import Command from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";

const custom: Record<string, number> = {
    [Config.client.id]: 100,
    "242843345402069002": 69,
    "339050872736579589": 69,
};

export default new Command(import.meta.url, "gayrate")
    .setCooldown(3e3)
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user"))
    .setOptionsParser(interaction => ({ user: interaction.data.options.getUser("user") ?? interaction.user }))
    .setAck("ephemeral-user")
    .setExecutor(async function (interaction, { user }) {
        const percent = custom[user.id] ?? Number(BigInt(user.id) % 100n);
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle(t("commands.gayrate.title", user.tag))
                .setDescription(t("commands.gayrate.body", user.tag, percent))
                .setThumbnail("https://assets.maid.gay/Gay.png")
                .toJSON(true),
        });
    });
