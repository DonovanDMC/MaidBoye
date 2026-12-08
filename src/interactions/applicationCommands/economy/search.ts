import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";

import { t } from "../../../i18n/index.ts";
import Command from "../../../util/cmd/Command.ts";
import { pickPlaces } from "../../../util/Earning.ts";
import { isNSFW } from "../../../util/Images.ts";
import State from "../../../util/State.ts";

import type { MessageActionRow } from "oceanic.js";

export default new Command(import.meta.url, "search")
    .setCooldown(30_000)
    .setExecutor(async function (interaction) {
        const buttons = new ComponentBuilder<MessageActionRow>();
        for (const place of pickPlaces(isNSFW(interaction.channel))) {
            buttons.addInteractionButton({ customID: State.new(interaction.user.id, "search", "place").with("place", place).encode(), label: t(`commands.search.places.${place}.name`), style: ButtonColors.BLURPLE });
        }
        await interaction.reply({ content: t("commands.search.pick"), components: buttons.toJSON() });
    });
