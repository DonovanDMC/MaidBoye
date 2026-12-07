import { makeEmbed } from "../../../util/Embeds.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { randomAnswer } from "../../applicationCommands/fun/8ball.ts";

export default defineComponent({
    command: "8ball",
    action: "new",
    async handle(interaction) {
        await interaction.editParent({ embeds: makeEmbed(false, undefined, interaction.message.embeds[0]).setImage(randomAnswer()).toJSON(true) });
    },
});
