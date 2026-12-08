import { tPlain } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { cosmeticPrice, getOwnedCosmetics } from "../../../util/Cosmetics.ts";
import { isNSFW } from "../../../util/Images.ts";
import { defineAutocomplete } from "../../../util/interactions/Handlers.ts";
import { isNSFWItem, itemPrice } from "../../../util/Items.ts";
import { COSMETICS, FOR_SALE } from "../../applicationCommands/economy/shop.ts";

export default defineAutocomplete({
    command: "shop",
    option: "item",
    location: ValidLocation.BOTH,
    async handle(interaction, focused) {
        const typed = String(focused.value).toLowerCase();
        const nsfw = isNSFW(interaction.channel);
        const owned = new Set(await getOwnedCosmetics(interaction.user.id));
        await interaction.result([
            ...FOR_SALE.filter(id => nsfw || !isNSFWItem(id)).map(id => ({ name: `${tPlain(`items.${id}.name`)} (${itemPrice(id)!.toLocaleString()})`, value: id })),
            ...COSMETICS.filter(id => !owned.has(id)).map(id => ({ name: `${tPlain(`cosmetics.${id}`)} (${cosmeticPrice(id).toLocaleString()})`, value: id })),
        ]
            .filter(({ name }) => name.toLowerCase().includes(typed))
            .slice(0, 25));
    },
});
