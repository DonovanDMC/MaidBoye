import { tPlain } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { isNSFW } from "../../../util/Images.ts";
import { defineAutocomplete } from "../../../util/interactions/Handlers.ts";
import { getInventory, isItem, isNSFWItem } from "../../../util/Items.ts";

export default defineAutocomplete({
    command: "item",
    option: "item",
    location: ValidLocation.BOTH,
    async handle(interaction, focused) {
        const typed = String(focused.value).toLowerCase();
        const nsfw = isNSFW(interaction.channel);
        // crates are opened with /item open, not used
        const owned = (await getInventory(interaction.user.id)).filter(({ item }) => isItem(item) && (nsfw || !isNSFWItem(item)));
        await interaction.result(owned
            .map(({ item, amount }) => ({ name: `${tPlain(`items.${item}.name`)} (x${amount.toLocaleString()})`, value: item }))
            .filter(({ name }) => name.toLowerCase().includes(typed))
            .slice(0, 25));
    },
});
