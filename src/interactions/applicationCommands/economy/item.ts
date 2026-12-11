import { ApplicationCommandOptionTypes, ComponentTypes } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import { bumpStat } from "../../../util/Achievements.ts";
import Command from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { isNSFW } from "../../../util/Images.ts";
import { type BoosterID, Boosters, type CrateID, Crates, getInventory, isItem, isNSFWItem, itemName, type ItemID, openCrate } from "../../../util/Items.ts";
import { useItem, Uses } from "../../../util/ItemUses.ts";
import { discordTime } from "../../../util/Moderation.ts";
import { useBooster } from "../../../util/Premium.ts";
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

async function boost(interaction: CommandInteraction, booster: BoosterID): Promise<void> {
    if (!(booster in Boosters)) return;
    const ends = await useBooster(interaction.user.id, booster);
    if (ends === null) {
        await interaction.reply({ content: t("commands.item.noBooster", itemName(booster)) });
        return;
    }
    await interaction.reply({ content: t("commands.item.boosted", itemName(booster), discordTime(ends, "R")) });
}

export default new Command(import.meta.url, "item")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "use")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "item").setRequired().setAutocomplete()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "open")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "crate").setRequired()
            .setChoices((Object.keys(Crates) as Array<CrateID>).map(crate => ({ name: t(`items.${crate}.name`), value: crate }))))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.INTEGER, "amount").setMinMax(1, 10)))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "boost")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "booster").setRequired()
            .setChoices((Object.keys(Boosters) as Array<BoosterID>).map(booster => ({ name: t(`items.${booster}.name`), value: booster })))))
    .setOptionsParser(interaction => ({
        sub: interaction.data.options.getSubCommand<["use" | "open" | "boost"]>(true)[0],
        item: interaction.data.options.getString("item"),
        crate: interaction.data.options.getString<CrateID>("crate"),
        booster: interaction.data.options.getString<BoosterID>("booster"),
        amount: interaction.data.options.getInteger("amount") ?? 1,
    }))
    .setExecutor(async function (interaction, { sub, item, crate, booster, amount }) {
        if (sub === "use") await use(interaction, item ?? "");
        else if (sub === "boost") await boost(interaction, booster!);
        else await open(interaction, crate!, amount);
    });
