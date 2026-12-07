import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type MessageActionRow, MessageFlags } from "oceanic.js";

import UserConfig, { MAX_PARTNERS } from "../../../db/Models/UserConfig.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { Icons } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import Yiffy from "../../../util/req/Yiffy.ts";
import State from "../../../util/State.ts";

export default new Command(import.meta.url, "marry")
    .setDescription("Marry someone!")
    .setValidLocation(ValidLocation.GUILD)
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setDescription("The user to marry").setRequired())
    .setOptionsParser(interaction => ({ member: interaction.data.options.getMember("user", true) }))
    .setUserLookup(true)
    .setAck(async function (interaction, { member }) {
        if (interaction.user.id === member.id) {
            await interaction.reply({ content: "H-hey! I know self love is important, but you've gotta try someone else..", flags: MessageFlags.EPHEMERAL });
            return false;
        }
        if (member.bot) {
            await interaction.reply({ content: "H-hey! You can't marry a bot..", flags: MessageFlags.EPHEMERAL });
            return false;
        }
        await interaction.defer();
    })
    .setExecutor(async function (interaction, { member }, _gConfig, uConfig) {
        if (uConfig.marriagePartners.length >= MAX_PARTNERS) {
            await interaction.reply({ content: "H-hey! Polyamory is great and all, but surely there's a limit?", flags: MessageFlags.EPHEMERAL });
            return;
        }
        if (uConfig.marriagePartners.includes(member.id)) {
            await interaction.reply({ content: `H-hey! You're already married to ${member.mention}..`, flags: MessageFlags.EPHEMERAL, allowedMentions: { users: false } });
            return;
        }
        const other = await UserConfig.get(member.id);
        if (other.marriagePartners.length >= MAX_PARTNERS) {
            await interaction.reply({ content: `H-hey! They're already married to ${MAX_PARTNERS} or more people..`, flags: MessageFlags.EPHEMERAL });
            return;
        }
        const img = await Yiffy.images.furry.propose();
        const count = other.marriagePartners.length;
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle("Marriage Proposal")
                .setDescription(`${interaction.user.mention} has proposed to ${member.mention}!\n${member.mention} do you accept?`)
                .setImage(img.url)
                // mentions don't work in footers
                .setFooter(`${member.username} is married to ${count} ${count === 1 ? "person" : "people"}.`, Icons.bot)
                .toJSON(true),
            components: new ComponentBuilder<MessageActionRow>(2)
                .addInteractionButton({ customID: State.new(member.id, "marry", "yes").with("partner", interaction.user.id).encode(), label: "Yes", style: ButtonColors.GREEN })
                .addInteractionButton({ customID: State.new(member.id, "marry", "no").with("partner", interaction.user.id).encode(), label: "No", style: ButtonColors.RED })
                .addInteractionButton({ customID: State.exit(interaction.user.id), label: "Exit", style: ButtonColors.RED })
                .toJSON(),
        });
    });
