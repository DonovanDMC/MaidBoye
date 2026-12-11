import Redis from "../../../db/Redis.ts";
import { t } from "../../../i18n/index.ts";
import { bumpStat } from "../../../util/Achievements.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { payOut, type PlaceID, Places, rollSearch } from "../../../util/Earning.ts";
import { boostedNote, formatCoins, getCurrency } from "../../../util/Economy.ts";
import { isNSFW } from "../../../util/Images.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { itemName } from "../../../util/Items.ts";
import { replaceContent } from "../../../util/Messages.ts";

export default defineComponent<ValidLocation.BOTH, { place: string }>({
    command: "search",
    action: "place",
    location: ValidLocation.BOTH,
    async handle(interaction, { place }) {
        if (!(place in Places) || (Places[place as PlaceID].nsfw && !isNSFW(interaction.channel))) return;
        // the first click takes it, so clicking twice can't pay twice
        if (await Redis.set(`search:${interaction.message.id}`, "", "EX", "3600", "NX") === null) {
            await interaction.editParent(replaceContent({ content: t("commands.search.taken") }));
            return;
        }
        const id = place as PlaceID, name = t(`commands.search.places.${id}.name`);
        const currency = await getCurrency(interaction.guildID);
        const result = rollSearch(id);
        const paid = await payOut(interaction.user.id, result.type === "coins" ? result.coins : 0, result.type === "item" ? result.item : null, `search:${id}`);
        await bumpStat(interaction.user.id, "search");
        const text = result.type === "coins" ? t(`commands.search.places.${id}.found`, formatCoins(paid.coins, currency))
            : (result.type === "item" ? t("commands.search.foundItem", name, itemName(result.item)) : t("commands.search.nothing", name));
        await interaction.editParent(replaceContent({ content: [text, t("commands.game.balance", formatCoins(paid.balance, currency)), ...(paid.multiplier === 1 ? [] : [boostedNote(paid.multiplier)])].join("\n") }));
    },
});
