import { t } from "../../../i18n/index.ts";
import Command from "../../../util/cmd/Command.ts";
import { Links } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";

export default new Command(import.meta.url, "help")
    .setAck("ephemeral")
    .setExecutor(async function (interaction) {
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle(t("commands.help.title"))
                .setDescription(t("commands.help.body", Links.discord))
                .toJSON(true),
        });
    });
