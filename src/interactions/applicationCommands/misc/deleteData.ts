import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";

import Command from "../../../util/cmd/Command.ts";
import { Colors } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import State from "../../../util/State.ts";

import type { MessageActionRow } from "oceanic.js";

export default new Command(import.meta.url, "delete-data")
    .setDescription("Delete the data I have stored about you")
    .setAck("ephemeral")
    .setExecutor(async function (interaction) {
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle("Delete Your Data")
                .setDescription([
                    "This will permanently delete:",
                    "- Your levels and xp in every server",
                    "- Your preferences (they'll go back to the defaults)",
                    "- Your marriages",
                    "- Your api key",
                    "- Any of your messages saved for snipes",
                    "- Your votes for me",
                    "",
                    "Moderation records about you (warnings, strikes, cases, timed bans/mutes) belong to the servers they were made in, and are kept.",
                    "",
                    "**This cannot be undone.**",
                ].join("\n"))
                .setColor(Colors.red)
                .toJSON(true),
            components: new ComponentBuilder<MessageActionRow>()
                .addInteractionButton({ customID: State.new(interaction.user.id, "delete-data", "confirm").encode(), label: "Delete My Data", style: ButtonColors.RED })
                .addInteractionButton({ customID: State.cancel(interaction.user.id), label: "Cancel", style: ButtonColors.GREY })
                .toJSON(),
        });
    });
