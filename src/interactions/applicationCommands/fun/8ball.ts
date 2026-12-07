import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type MessageActionRow } from "oceanic.js";

import Command from "../../../util/cmd/Command.ts";
import { EightBallAnswers, Icons } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import State from "../../../util/State.ts";

export function randomAnswer(): string {
    return EightBallAnswers[Math.floor(Math.random() * EightBallAnswers.length)]!;
}

export default new Command(import.meta.url, "8ball")
    .setDescription("Ask the magic 8 ball")
    .setCooldown(3e3)
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "question").setDescription("The question to ask the magic 8 ball").setRequired())
    .setOptionsParser(interaction => ({ question: interaction.data.options.getString("question", true) }))
    .setAck("ephemeral-user")
    .setExecutor(async function (interaction, { question }) {
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle("8ball Question")
                .setDescription(`You Asked:\n\`\`\`\n${question}\`\`\`\nThe Magic 8Ball's Answer:`)
                .setImage(randomAnswer())
                .setFooter("Disclaimer: Do not take any answers seriously!", Icons.bot)
                .toJSON(true),
            components: new ComponentBuilder<MessageActionRow>()
                .addInteractionButton({ customID: State.new(interaction.user.id, "8ball", "new").encode(), label: "New Answer", style: ButtonColors.BLURPLE })
                .addInteractionButton({ customID: State.exit(interaction.user.id), label: "Exit", style: ButtonColors.BLURPLE })
                .toJSON(),
        });
    });
