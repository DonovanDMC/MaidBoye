import { MessageFlags } from "oceanic.js";

import UserConfig, { MAX_PARTNERS } from "../../../db/Models/UserConfig.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";

export default defineComponent<ValidLocation.GUILD, { partner: string }>({
    command: "marry",
    action: "yes",
    location: ValidLocation.GUILD,
    async handle(interaction, { partner }) {
        switch (await UserConfig.marry(interaction.user.id, partner)) {
            case "already": {
                await interaction.reply({ content: `H-hey! You're already married to <@${partner}>..`, flags: MessageFlags.EPHEMERAL, allowedMentions: { users: false } });
                return;
            }
            case "limit": {
                await interaction.reply({ content: `H-hey! One of you is already married to ${MAX_PARTNERS} or more people..`, flags: MessageFlags.EPHEMERAL });
                return;
            }
            case "married": {
                await interaction.editParent(replaceContent({
                    embeds: makeEmbed(true, undefined, interaction.message.embeds[0]).setTitle("Congrats!").setDescription(`Congrats <@${partner}> and <@${interaction.user.id}>!`).toJSON(true),
                }));
            }
        }
    },
});
