import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type MessageActionRow, MessageFlags } from "oceanic.js";

import UserConfig, { MAX_PARTNERS } from "../../../db/Models/UserConfig.ts";
import { t } from "../../../i18n/index.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { Icons } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import Yiffy from "../../../util/req/Yiffy.ts";
import State from "../../../util/State.ts";

export default new Command(import.meta.url, "marry")
    .setValidLocation(ValidLocation.GUILD)
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setRequired())
    .setOptionsParser(interaction => ({ member: interaction.data.options.getMember("user", true) }))
    .setUserLookup(true)
    .setAck(async function (interaction, { member }) {
        if (interaction.user.id === member.id) {
            await interaction.reply({ content: t("commands.marry.self"), flags: MessageFlags.EPHEMERAL });
            return false;
        }
        if (member.bot) {
            await interaction.reply({ content: t("commands.marry.bot"), flags: MessageFlags.EPHEMERAL });
            return false;
        }
        await interaction.defer();
    })
    .setExecutor(async function (interaction, { member }, _gConfig, uConfig) {
        if (uConfig.marriagePartners.length >= MAX_PARTNERS) {
            await interaction.reply({ content: t("commands.marry.tooMany"), flags: MessageFlags.EPHEMERAL });
            return;
        }
        if (uConfig.marriagePartners.includes(member.id)) {
            await interaction.reply({ content: t("commands.marry.already", member.mention), flags: MessageFlags.EPHEMERAL, allowedMentions: { users: false } });
            return;
        }
        const other = await UserConfig.get(member.id);
        if (other.marriagePartners.length >= MAX_PARTNERS) {
            await interaction.reply({ content: t("commands.marry.theyHaveTooMany", MAX_PARTNERS), flags: MessageFlags.EPHEMERAL });
            return;
        }
        const img = await Yiffy.images.furry.propose();
        const count = other.marriagePartners.length;
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle(t("commands.marry.title"))
                .setDescription(t("commands.marry.body", interaction.user.mention, member.mention))
                .setImage(img.url)
                // mentions don't work in footers
                .setFooter(t("commands.marry.footer", member.username, count), Icons.bot)
                .toJSON(true),
            components: new ComponentBuilder<MessageActionRow>(2)
                .addInteractionButton({ customID: State.new(member.id, "marry", "yes").with("partner", interaction.user.id).encode(), label: t("common.buttons.yes"), style: ButtonColors.GREEN })
                .addInteractionButton({ customID: State.new(member.id, "marry", "no").with("partner", interaction.user.id).encode(), label: t("common.buttons.no"), style: ButtonColors.RED })
                .addInteractionButton({ customID: State.exit(interaction.user.id), label: t("common.buttons.exit"), style: ButtonColors.RED })
                .toJSON(),
        });
    });
