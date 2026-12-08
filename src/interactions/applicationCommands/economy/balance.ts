import { ApplicationCommandOptionTypes } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command from "../../../util/cmd/Command.ts";
import { formatCoins, getBalance, getCurrency } from "../../../util/Economy.ts";
import { makeEmbed } from "../../../util/Embeds.ts";

export default new Command(import.meta.url, "balance")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user"))
    .setOptionsParser(interaction => ({ user: interaction.data.options.getUser("user") ?? interaction.user }))
    .setExecutor(async function (interaction, { user }) {
        const coins = formatCoins(await getBalance(user.id), await getCurrency(interaction.guildID));
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle(t("commands.balance.title", user.tag))
                .setDescription(user.id === interaction.user.id ? t("commands.balance.self", coins) : t("commands.balance.body", coins))
                .toJSON(true),
        });
    });
