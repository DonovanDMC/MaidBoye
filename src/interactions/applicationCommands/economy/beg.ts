import { t } from "../../../i18n/index.ts";
import { bumpStat } from "../../../util/Achievements.ts";
import Command from "../../../util/cmd/Command.ts";
import { payOut, rollBeg } from "../../../util/Earning.ts";
import { boostedNote, formatCoins, getCurrency } from "../../../util/Economy.ts";
import { isNSFW } from "../../../util/Images.ts";

const pick = <T>(list: Array<T>): T => list[Math.floor(Math.random() * list.length)]!;

export default new Command(import.meta.url, "beg")
    .setCooldown(45_000)
    .setExecutor(async function (interaction) {
        const currency = await getCurrency(interaction.guildID);
        // somewhere nsfw, some of who's asked are lewd, and give more
        const lewd = isNSFW(interaction.channel) && Math.random() < 0.4;
        const person = pick(t(lewd ? "commands.beg.lewdPeople" : "commands.beg.people"));
        const coins = rollBeg(lewd);
        await bumpStat(interaction.user.id, "beg");
        if (coins === 0) {
            await interaction.reply({ content: t("commands.beg.refused", person) });
            return;
        }
        const paid = await payOut(interaction.user.id, coins, null, "beg");
        await interaction.reply({
            content: [
                t(lewd ? "commands.beg.lewdGave" : "commands.beg.gave", person, formatCoins(paid.coins, currency)),
                t("commands.game.balance", formatCoins(paid.balance, currency)),
                ...(paid.multiplier === 1 ? [] : [boostedNote(paid.multiplier)]),
            ].join("\n"),
        });
    });
