import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type MessageActionRow } from "oceanic.js";

import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import State from "../../../util/State.ts";

export default new Command(import.meta.url, "divorce")
    .setDescription("Leave one of your partners.")
    .setValidLocation(ValidLocation.GUILD)
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setDescription("The user to divorce.").setRequired())
    .setOptionsParser(interaction => ({ user: interaction.data.options.getUser("user", true) }))
    .setUserLookup(true)
    .setExecutor(async function (interaction, { user }, _gConfig, uConfig) {
        if (!uConfig.marriagePartners.includes(user.id)) {
            await interaction.reply({ content: `H-hey! You aren't married to ${user.mention}...` });
            return;
        }
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user).setTitle("Divorce").setDescription(`Are you sure you want to divorce ${user.mention}?`).toJSON(true),
            components: new ComponentBuilder<MessageActionRow>()
                .addInteractionButton({ customID: State.new(interaction.user.id, "divorce", "yes").with("dUser", user.id).encode(), label: "Yes", style: ButtonColors.GREEN })
                .addInteractionButton({ customID: State.new(interaction.user.id, "divorce", "no").with("dUser", user.id).encode(), label: "No", style: ButtonColors.RED })
                .toJSON(),
        });
    });
