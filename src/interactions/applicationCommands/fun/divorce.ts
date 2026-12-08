import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type MessageActionRow } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import State from "../../../util/State.ts";

export default new Command(import.meta.url, "divorce")
    .setValidLocation(ValidLocation.GUILD)
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setRequired())
    .setOptionsParser(interaction => ({ user: interaction.data.options.getUser("user", true) }))
    .setUserLookup(true)
    .setExecutor(async function (interaction, { user }, _gConfig, uConfig) {
        if (!uConfig.marriagePartners.includes(user.id)) {
            await interaction.reply({ content: t("commands.divorce.notMarried", user.mention) });
            return;
        }
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user).setTitle(t("commands.divorce.title")).setDescription(t("commands.divorce.confirm", user.mention)).toJSON(true),
            components: new ComponentBuilder<MessageActionRow>()
                .addInteractionButton({ customID: State.new(interaction.user.id, "divorce", "yes").with("dUser", user.id).encode(), label: t("common.buttons.yes"), style: ButtonColors.GREEN })
                .addInteractionButton({ customID: State.new(interaction.user.id, "divorce", "no").with("dUser", user.id).encode(), label: t("common.buttons.no"), style: ButtonColors.RED })
                .toJSON(),
        });
    });
