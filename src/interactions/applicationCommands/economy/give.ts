import { ApplicationCommandOptionTypes } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command from "../../../util/cmd/Command.ts";
import { formatCoins, getBalance, getCurrency, transfer } from "../../../util/Economy.ts";

export default new Command(import.meta.url, "give")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setRequired())
    .addOption(new Command.Option(ApplicationCommandOptionTypes.INTEGER, "amount").setRequired().setMinMax(1, 1_000_000_000))
    .setOptionsParser(interaction => ({ user: interaction.data.options.getUser("user", true), amount: interaction.data.options.getInteger("amount", true) }))
    .setExecutor(async function (interaction, { user, amount }) {
        if (user.id === interaction.user.id || user.bot) {
            await interaction.reply({ content: t(user.bot ? "commands.give.bot" : "commands.give.self") });
            return;
        }
        const currency = await getCurrency(interaction.guildID);
        const left = await transfer(interaction.user.id, user.id, amount);
        if (left === null) {
            await interaction.reply({ content: t("commands.give.notEnough", formatCoins(await getBalance(interaction.user.id), currency)) });
            return;
        }
        await interaction.reply({ content: t("commands.give.done", formatCoins(amount, currency), user.mention, formatCoins(left, currency)), allowedMentions: { users: false } });
    });
