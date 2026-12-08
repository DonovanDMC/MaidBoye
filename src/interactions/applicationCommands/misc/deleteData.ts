import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";

import { t } from "../../../i18n/index.ts";
import Command from "../../../util/cmd/Command.ts";
import { Colors } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import State from "../../../util/State.ts";

import type { MessageActionRow } from "oceanic.js";

export default new Command(import.meta.url, "delete-data")
    .setAck("ephemeral")
    .setExecutor(async function (interaction) {
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle(t("commands.delete-data.title"))
                .setDescription(t("commands.delete-data.body"))
                .setColor(Colors.red)
                .toJSON(true),
            components: new ComponentBuilder<MessageActionRow>()
                .addInteractionButton({ customID: State.new(interaction.user.id, "delete-data", "confirm").encode(), label: t("commands.delete-data.confirm"), style: ButtonColors.RED })
                .addInteractionButton({ customID: State.cancel(interaction.user.id), label: t("common.buttons.cancel"), style: ButtonColors.GREY })
                .toJSON(),
        });
    });
