import { t } from "../../../i18n/index.ts";
import { bumpStat } from "../../../util/Achievements.ts";
import Command from "../../../util/cmd/Command.ts";
import { payOut, rollPerform } from "../../../util/Earning.ts";
import { boostedNote, formatCoins, getCurrency } from "../../../util/Economy.ts";
import { itemName } from "../../../util/Items.ts";

export default new Command(import.meta.url, "perform")
    .setRestrictions("nsfw")
    .setCooldown(600_000)
    .setExecutor(async function (interaction) {
        const currency = await getCurrency(interaction.guildID);
        const acts = t("commands.perform.acts");
        const { coins, item } = rollPerform();
        const paid = await payOut(interaction.user.id, coins, item, "perform");
        await bumpStat(interaction.user.id, "perform");
        await interaction.reply({
            content: [
                t("commands.perform.done", acts[Math.floor(Math.random() * acts.length)]!, formatCoins(paid.coins, currency)),
                ...(item === null ? [] : [t("commands.perform.item", itemName(item))]),
                t("commands.game.balance", formatCoins(paid.balance, currency)),
                ...(paid.multiplier === 1 ? [] : [boostedNote(paid.multiplier)]),
            ].join("\n"),
        });
    });
