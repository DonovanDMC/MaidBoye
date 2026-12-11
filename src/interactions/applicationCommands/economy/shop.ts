import { ApplicationCommandOptionTypes } from "oceanic.js";

import DB from "../../../db/DB.ts";
import { t } from "../../../i18n/index.ts";
import Command from "../../../util/cmd/Command.ts";
import { Accents, Backgrounds, buyCosmetic, cosmeticName, cosmeticPrice, getOwnedCosmetics, isCosmetic, type CosmeticID } from "../../../util/Cosmetics.ts";
import { addCoins, type Currency, formatCoins, formatPrice, getBalance, getCurrency } from "../../../util/Economy.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { isNSFW } from "../../../util/Images.ts";
import { addItem, type AnyItemID, Crates, isCrate, isItem, isNSFWItem, itemArtist, itemName, itemPrice, Items } from "../../../util/Items.ts";

// crates first, then cheapest to priciest
export const FOR_SALE = ([...Object.keys(Crates), ...Object.keys(Items)] as Array<AnyItemID>).filter(id => itemPrice(id) !== null);
export const COSMETICS = [...Object.keys(Accents), ...Object.keys(Backgrounds)] as Array<CosmeticID>;

const lines = (ids: Array<AnyItemID>, currency: Currency): Array<string> => ids.map(id => t("commands.shop.line", itemName(id), formatPrice(itemPrice(id)!, currency), t(`items.${id}.description`), itemArtist(id)));

export type ShopSection = "items" | "lewd" | "cosmetics";

// one section at a time, discord only allows 6000 characters across all of a message's embeds
export function shopPage(section: ShopSection, currency: Currency, balance: number, owned: Set<CosmeticID>): { description: string; title: string } {
    switch (section) {
        case "items": return { title: t("commands.shop.title"), description: [t("commands.shop.intro", formatCoins(balance, currency)), "", ...lines(FOR_SALE.filter(id => !isNSFWItem(id)), currency)].join("\n") };
        case "lewd": return { title: t("commands.shop.lewdTitle"), description: [t("commands.shop.lewdIntro"), "", ...lines(FOR_SALE.filter(isNSFWItem), currency)].join("\n") };
        case "cosmetics": return {
            title: t("commands.shop.cosmeticsTitle"),
            description: [t("commands.shop.cosmeticsIntro"), "", ...COSMETICS.map(id => t("commands.shop.cosmeticLine", cosmeticName(id), formatPrice(cosmeticPrice(id), currency), owned.has(id)))].join("\n"),
        };
    }
}

export default new Command(import.meta.url, "shop")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "list")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "section")
            .setChoices((["items", "lewd", "cosmetics"] as const).map(section => ({ name: t(`commands.shop.sectionNames.${section}`), value: section })))))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "buy")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "item").setRequired().setAutocomplete())
        .addOption(new Command.Option(ApplicationCommandOptionTypes.INTEGER, "amount").setMinMax(1, 100)))
    .setOptionsParser(interaction => ({
        sub: interaction.data.options.getSubCommand<["list" | "buy"]>(true)[0],
        item: interaction.data.options.getString("item"),
        amount: interaction.data.options.getInteger("amount") ?? 1,
        section: interaction.data.options.getString<ShopSection>("section") ?? "items",
    }))
    .setExecutor(async function (interaction, { sub, item, amount, section }) {
        const currency = await getCurrency(interaction.guildID);
        const nsfw = isNSFW(interaction.channel);
        if (sub === "list") {
            if (section === "lewd" && !nsfw) {
                await interaction.reply({ content: t("common.checks.nsfw") });
                return;
            }
            const page = shopPage(section, currency, await getBalance(interaction.user.id), new Set(await getOwnedCosmetics(interaction.user.id)));
            await interaction.reply({ embeds: makeEmbed(true, interaction.user).setTitle(page.title).setDescription(page.description).setFooter(t("commands.shop.sections")).toJSON(true) });
            return;
        }
        if (item !== undefined && isCosmetic(item)) {
            await buyCosmeticFor(interaction.user.id, item, currency, async content => interaction.reply({ content }));
            return;
        }
        // typed in by hand, so it might not be real
        const id = item !== undefined && (isItem(item) || isCrate(item)) ? item : undefined;
        const price = id === undefined ? null : itemPrice(id);
        if (id === undefined || price === null) {
            await interaction.reply({ content: t("commands.shop.notForSale") });
            return;
        }
        if (isNSFWItem(id) && !nsfw) {
            await interaction.reply({ content: t("common.checks.nsfw") });
            return;
        }
        const cost = price * amount;
        // paid and given together, so a failure can't take the coins without the item
        const left = await DB.begin<number | null>(async () => {
            const balance = await addCoins(interaction.user.id, -cost, `shop:${id}:${amount}`);
            if (balance !== null) await addItem(interaction.user.id, id, amount, `shop:${id}:${amount}`);
            return balance;
        });
        if (left === null) {
            await interaction.reply({ content: t("commands.shop.notEnough", formatCoins(cost, currency), formatCoins(await getBalance(interaction.user.id), currency)) });
            return;
        }
        await interaction.reply({ content: t("commands.shop.bought", itemName(id, amount), formatCoins(cost, currency), formatCoins(left, currency)) });
    });

async function buyCosmeticFor(user: string, id: CosmeticID, currency: Currency, reply: (content: string) => Promise<unknown>): Promise<void> {
    const cost = cosmeticPrice(id);
    const result = await buyCosmetic(user, id);
    if (result === "owned") await reply(t("commands.shop.alreadyOwned", cosmeticName(id)));
    else if (result === null) await reply(t("commands.shop.notEnough", formatCoins(cost, currency), formatCoins(await getBalance(user), currency)));
    else await reply(t("commands.shop.boughtCosmetic", cosmeticName(id), formatCoins(cost, currency), formatCoins(result, currency)));
}
