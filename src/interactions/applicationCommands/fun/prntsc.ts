import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";

import { t } from "../../../i18n/index.ts";
import Command from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { prntsc } from "../../../util/req/Prntsc.ts";
import State from "../../../util/State.ts";

import type { InteractionContent, MessageActionRow, User } from "oceanic.js";

export async function prntscMessage(user: User): Promise<InteractionContent> {
    const image = await prntsc();
    if (image === null) return { content: t("commands.prntsc.notFound"), embeds: [], components: [], attachments: [] };
    return {
        content: "",
        embeds: makeEmbed(true, user)
            .setImage(`attachment://${image.name}`)
            .setURL(image.link)
            .setDescription(t("commands.prntsc.body", image.link))
            .toJSON(true),
        files: [{ name: image.name, contents: image.file }],
        attachments: [{ id: 0 }],
        components: new ComponentBuilder<MessageActionRow>()
            .addInteractionButton({ customID: State.new(user.id, "prntsc", "new").encode(), label: t("commands.prntsc.newImage"), style: ButtonColors.BLURPLE })
            .addInteractionButton({ customID: State.exit(user.id), label: t("common.buttons.exit"), style: ButtonColors.RED })
            .toJSON(),
    };
}

export default new Command(import.meta.url, "prntsc")
    .setRestrictions("nsfw")
    .setCooldown(3e3)
    .setExecutor(async function (interaction) {
        await interaction.reply(await prntscMessage(interaction.user));
    });
