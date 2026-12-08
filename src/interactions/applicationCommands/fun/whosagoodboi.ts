import { ApplicationCommandOptionTypes } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";

export default new Command(import.meta.url, "whosagoodboi")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user"))
    .setOptionsParser(interaction => ({ user: interaction.data.options.getUserOption("user")?.value ?? null }))
    .setExecutor(async function (interaction, { user }) {
        let description = t("commands.whosagoodboi.you");
        if (user === this.user.id) description = t("commands.whosagoodboi.me");
        else if (user !== null) description = t("commands.whosagoodboi.them", user);
        await interaction.reply({ embeds: makeEmbed(true, interaction.user).setTitle(t("commands.whosagoodboi.title")).setDescription(description).toJSON(true) });
    });
