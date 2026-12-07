import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";

import Command from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { prntsc } from "../../../util/req/Prntsc.ts";
import State from "../../../util/State.ts";

import type { InteractionContent, MessageActionRow, User } from "oceanic.js";

export async function prntscMessage(user: User): Promise<InteractionContent> {
    const image = await prntsc();
    if (image === null) return { content: "H-hey! I couldn't find a screenshot this time.. Try again?", embeds: [], components: [], attachments: [] };
    return {
        content: "",
        embeds: makeEmbed(true, user)
            .setImage(`attachment://${image.name}`)
            .setURL(image.link)
            .setDescription(`${image.link}\nWe are not responsible for the contents of this message. The code is randomly generated.`)
            .toJSON(true),
        files: [{ name: image.name, contents: image.file }],
        attachments: [{ id: 0 }],
        components: new ComponentBuilder<MessageActionRow>()
            .addInteractionButton({ customID: State.new(user.id, "prntsc", "new").encode(), label: "New Image", style: ButtonColors.BLURPLE })
            .addInteractionButton({ customID: State.exit(user.id), label: "Exit", style: ButtonColors.RED })
            .toJSON(),
    };
}

export default new Command(import.meta.url, "prntsc")
    .setDescription("Get a random screenshot from prnt.sc")
    .setRestrictions("nsfw")
    .setCooldown(3e3)
    .setExecutor(async function (interaction) {
        await interaction.reply(await prntscMessage(interaction.user));
    });
