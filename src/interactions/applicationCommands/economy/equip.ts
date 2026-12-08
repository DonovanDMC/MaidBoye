import { ApplicationCommandOptionTypes } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command from "../../../util/cmd/Command.ts";
import { cosmeticName, cosmeticSlot, getOwnedCosmetics, isCosmetic, resetRankCardStyle, setRankCardStyle, type CosmeticSlot } from "../../../util/Cosmetics.ts";

// picked in the autocomplete to go back to the default
export const DEFAULT = "default";

const nameOption = (): InstanceType<typeof Command.Option> => new Command.Option(ApplicationCommandOptionTypes.STRING, "name").setRequired().setAutocomplete();

export default new Command(import.meta.url, "equip")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "accent").addOption(nameOption()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "background").addOption(nameOption()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "reset"))
    .setOptionsParser(interaction => ({
        sub: interaction.data.options.getSubCommand<[CosmeticSlot | "reset"]>(true)[0],
        name: interaction.data.options.getString("name"),
    }))
    .setAck("ephemeral")
    .setExecutor(async function (interaction, { sub, name }) {
        if (sub === "reset") {
            await resetRankCardStyle(interaction.user.id);
            await interaction.reply({ content: t("commands.equip.reset") });
            return;
        }
        if (name === DEFAULT) {
            await setRankCardStyle(interaction.user.id, sub, null);
            await interaction.reply({ content: t("commands.equip.removed", sub) });
            return;
        }
        // typed in by hand, so it might not be theirs or even real
        if (name === undefined || !isCosmetic(name) || cosmeticSlot(name) !== sub || !(await getOwnedCosmetics(interaction.user.id)).includes(name)) {
            await interaction.reply({ content: t("commands.equip.notOwned") });
            return;
        }
        await setRankCardStyle(interaction.user.id, sub, name);
        await interaction.reply({ content: t("commands.equip.done", cosmeticName(name)) });
    });
