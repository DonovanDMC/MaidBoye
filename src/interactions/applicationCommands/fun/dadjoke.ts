import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";

import Config from "../../../config/Config.ts";
import { t } from "../../../i18n/index.ts";
import Command from "../../../util/cmd/Command.ts";
import { Colors } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import State from "../../../util/State.ts";

import type { InteractionContent, MessageActionRow, User } from "oceanic.js";

export async function dadjoke(user: User): Promise<InteractionContent> {
    const res = await fetch("https://icanhazdadjoke.com", { headers: { "Accept": "application/json", "User-Agent": Config.userAgent } });
    if (!res.ok) throw new Error(`icanhazdadjoke failed with ${res.status}`);
    const { joke } = await res.json() as { joke: string };
    return {
        // sauce: https://e926.net/posts/1535420
        embeds: makeEmbed(true, user).setDescription(joke).setThumbnail("https://assets.maid.gay/dadjoke.png").setColor(Colors.gold).toJSON(true),
        components: new ComponentBuilder<MessageActionRow>()
            .addInteractionButton({ customID: State.new(user.id, "dadjoke", "new").encode(), label: t("commands.dadjoke.newJoke"), style: ButtonColors.BLURPLE })
            .addInteractionButton({ customID: State.exit(user.id), label: t("common.buttons.exit"), style: ButtonColors.RED })
            .toJSON(),
    };
}

export default new Command(import.meta.url, "dadjoke")
    .setAck("ephemeral-user")
    .setExecutor(async function (interaction) {
        await interaction.reply(await dadjoke(interaction.user));
    });
