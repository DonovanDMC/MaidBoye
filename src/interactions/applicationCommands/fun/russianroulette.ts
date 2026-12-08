import { ApplicationCommandOptionTypes } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";

export default new Command(import.meta.url, "russianroulette")
    .setValidLocation(ValidLocation.GUILD)
    .addOption(new Command.Option(ApplicationCommandOptionTypes.INTEGER, "bullets").setMinMax(1, 6))
    .setOptionsParser(interaction => ({ bullets: interaction.data.options.getInteger("bullets") ?? 3 }))
    .setExecutor(async function (interaction, { bullets }) {
        await interaction.reply({ content: Math.floor(Math.random() * 6) < bullets ? t("commands.russianroulette.died") : t("commands.russianroulette.lived") });
    });
