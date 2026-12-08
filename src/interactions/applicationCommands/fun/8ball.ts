import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type MessageActionRow } from "oceanic.js";

import { t, tPlain } from "../../../i18n/index.ts";
import Command from "../../../util/cmd/Command.ts";
import { EightBallAnswers, Icons } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import State from "../../../util/State.ts";

export function randomAnswer(): string {
    return EightBallAnswers[Math.floor(Math.random() * EightBallAnswers.length)]!;
}

export default new Command(import.meta.url, "8ball")
    .setCooldown(3e3)
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "question").setRequired())
    .setOptionsParser(interaction => ({ question: interaction.data.options.getString("question", true) }))
    .setAck("ephemeral-user")
    .setExecutor(async function (interaction, { question }) {
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle(t("commands.8ball.title"))
                .setDescription(t("commands.8ball.body", question))
                .setImage(randomAnswer())
                .setFooter(tPlain("commands.8ball.footer"), Icons.bot)
                .toJSON(true),
            components: new ComponentBuilder<MessageActionRow>()
                .addInteractionButton({ customID: State.new(interaction.user.id, "8ball", "new").encode(), label: t("commands.8ball.newAnswer"), style: ButtonColors.BLURPLE })
                .addInteractionButton({ customID: State.exit(interaction.user.id), label: t("common.buttons.exit"), style: ButtonColors.BLURPLE })
                .toJSON(),
        });
    });
