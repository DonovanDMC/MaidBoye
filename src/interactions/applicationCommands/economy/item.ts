import { ApplicationCommandOptionTypes, ComponentTypes } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import { bumpStat } from "../../../util/Achievements.ts";
import Command from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { isNSFW } from "../../../util/Images.ts";
import { type CrateID, Crates, getInventory, isItem, isNSFWItem, itemName, type ItemID, openCrate } from "../../../util/Items.ts";
import { useItem, Uses } from "../../../util/ItemUses.ts";
import State from "../../../util/State.ts";

import type { CommandInteraction } from "../../../util/cmd/Command.ts";

/** What gets said when it's used, all use texts take the same two names */
export const useText = (item: ItemID, user: string, target: string | null): string => t(`uses.${item}` as "uses.cookie", user, target ?? "");

async function use(interaction: CommandInteraction, item: string): Promise<void> {
    // typed in by hand, so it might not be real
    if (!isItem(item) || !(await getInventory(interaction.user.id)).some(entry => entry.item === item)) {
        await interaction.reply({ content: t("commands.item.notOwned") });
        return;
    }
    if (isNSFWItem(item) && !isNSFW(interaction.channel)) {
        await interaction.reply({ content: t("common.checks.nsfw") });
        return;
    }
    // who it's used on is picked after, since not every item needs someone
    if (Uses[item].target) {
        await interaction.reply({
            content: t("commands.item.pick", itemName(item)),
            components: [{
                type: ComponentTypes.ACTION_ROW,
                components: [{ type: ComponentTypes.USER_SELECT, customID: State.new(interaction.user.id, "item", "target").with("item", item).encode(), placeholder: t("commands.item.placeholder") }],
            }],
        });
        return;
    }
    if (!await useItem(interaction.user.id, item, null)) {
        await interaction.reply({ content: t("commands.item.gone") });
        return;
    }
    await interaction.reply({ content: useText(item, interaction.user.mention, null), allowedMentions: { users: false } });
}

async function open(interaction: CommandInteraction, crate: CrateID, amount: number): Promise<void> {
    if (!(crate in Crates)) return;
    if (Crates[crate].nsfw && !isNSFW(interaction.channel)) {
        await interaction.reply({ content: t("common.checks.nsfw") });
        return;
    }
    const found = await openCrate(interaction.user.id, crate, amount);
    if (found === null) {
        const have = (await getInventory(interaction.user.id)).find(entry => entry.item === crate)?.amount ?? 0;
        await interaction.reply({ content: t("commands.item.notEnough", itemName(crate), have) });
        return;
    }
    await bumpStat(interaction.user.id, "crates", amount);
    const counts = new Map<ItemID, number>();
    for (const item of found) counts.set(item, (counts.get(item) ?? 0) + 1);
    await interaction.reply({
        embeds: makeEmbed(true, interaction.user)
            .setTitle(t("commands.item.openTitle"))
            .setDescription(t("commands.item.opened", [...counts].map(([item, count]) => itemName(item, count)).join("\n")))
            .toJSON(true),
    });
}

export default new Command(import.meta.url, "item")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "use")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "item").setRequired().setAutocomplete()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "open")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "crate").setRequired()
            .setChoices((Object.keys(Crates) as Array<CrateID>).map(crate => ({ name: t(`items.${crate}.name`), value: crate }))))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.INTEGER, "amount").setMinMax(1, 10)))
    .setOptionsParser(interaction => ({
        sub: interaction.data.options.getSubCommand<["use" | "open"]>(true)[0],
        item: interaction.data.options.getString("item"),
        crate: interaction.data.options.getString<CrateID>("crate"),
        amount: interaction.data.options.getInteger("amount") ?? 1,
    }))
    .setExecutor(async function (interaction, { sub, item, crate, amount }) {
        if (sub === "use") await use(interaction, item ?? "");
        else await open(interaction, crate!, amount);
    });
