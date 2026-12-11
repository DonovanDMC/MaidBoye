import { ApplicationCommandOptionTypes } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command from "../../../util/cmd/Command.ts";
import { Icons } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { isNSFW } from "../../../util/Images.ts";
import { getInventory, isBooster, isCrate, isNSFWItem, itemName, Items } from "../../../util/Items.ts";

export default new Command(import.meta.url, "inventory")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user"))
    .setOptionsParser(interaction => ({ user: interaction.data.options.getUser("user") ?? interaction.user }))
    .setExecutor(async function (interaction, { user }) {
        const all = await getInventory(user.id);
        const self = user.id === interaction.user.id;
        if (all.length === 0) {
            await interaction.reply({ content: t(self ? "commands.inventory.empty" : "commands.inventory.emptyOther") });
            return;
        }
        // lewd things stay out of sfw channels, they're only counted
        const nsfw = isNSFW(interaction.channel);
        const inventory = all.filter(({ item }) => nsfw || !isNSFWItem(item));
        const hidden = all.length - inventory.length;
        // grouped under their rarity, crates and boosters last
        const groups = new Map<string, Array<string>>();
        for (const { item, amount } of inventory) {
            const group = isBooster(item) ? t("commands.rarities.boosters") : (isCrate(item) ? t("commands.rarities.crates") : t(`commands.rarities.${Items[item].rarity}`));
            groups.set(group, [...groups.get(group) ?? [], itemName(item, amount)]);
        }
        const total = inventory.reduce((sum, { amount }) => sum + amount, 0);
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle(t("commands.inventory.title", user.tag))
                .setDescription([
                    ...[...groups].map(([group, lines]) => `**${group}**\n${lines.join("\n")}`),
                    ...(hidden === 0 ? [] : [t("commands.inventory.hidden", hidden)]),
                ].join("\n\n"))
                .setFooter(t("commands.inventory.footer", total), Icons.bot)
                .toJSON(true),
        });
    });
