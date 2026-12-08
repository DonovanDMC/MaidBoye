import { ApplicationCommandOptionTypes } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import { bumpStat } from "../../../util/Achievements.ts";
import Command from "../../../util/cmd/Command.ts";
import { formatCoins, getBalance, getCurrency } from "../../../util/Economy.ts";
import { Bets, coinflip, type CoinSide, type Game, russianroulette, settle, slots } from "../../../util/Games.ts";
import { itemEmoji } from "../../../util/Items.ts";

const betOption = (): InstanceType<typeof Command.Option> => new Command.Option(ApplicationCommandOptionTypes.INTEGER, "bet").setRequired().setMinMax(Bets.min, Bets.max);

export default new Command(import.meta.url, "game")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "coinflip")
        .addOption(betOption())
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "side").setRequired()
            .setChoices((["heads", "tails"] as const).map(side => ({ name: t(`commands.game.sides.${side}`), value: side })))))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "slots").addOption(betOption()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "russianroulette")
        .addOption(betOption())
        .addOption(new Command.Option(ApplicationCommandOptionTypes.INTEGER, "bullets").setMinMax(1, 5)))
    .setOptionsParser(interaction => ({
        game: interaction.data.options.getSubCommand<[Game]>(true)[0],
        bet: interaction.data.options.getInteger("bet", true),
        side: interaction.data.options.getString<CoinSide>("side") ?? "heads",
        bullets: interaction.data.options.getInteger("bullets") ?? 1,
    }))
    .setCooldown(5000)
    .setExecutor(async function (interaction, { game, bet, side, bullets }) {
        const currency = await getCurrency(interaction.guildID);
        const coins = (amount: number): string => formatCoins(amount, currency);
        // decided first, but nothing is said about it unless they can cover the bet
        let payout: number, text: string, special: "edge" | "jackpot" | "nine-lives" | null = null;
        switch (game) {
            case "coinflip": {
                const round = coinflip(bet, side);
                payout = round.payout;
                if (round.result === "edge") special = "edge";
                text = round.result === "edge" ? t("commands.game.coinflip.edge", coins(bet))
                    : t(`commands.game.coinflip.${payout === 0 ? "lost" : "won"}`, t(`commands.game.sides.${round.result}`), coins(payout === 0 ? bet : payout - bet));
                break;
            }
            case "slots": {
                const round = slots(bet);
                payout = round.payout;
                if (round.result.every(symbol => symbol === "crown")) special = "jackpot";
                const reels = `## ${round.result.map(itemEmoji).join(" ")}`;
                text = payout > bet ? t("commands.game.slots.jackpot", reels, coins(payout - bet)) : (payout === bet ? t("commands.game.slots.pair", reels) : t("commands.game.slots.lost", reels, coins(bet)));
                break;
            }
            case "russianroulette": {
                const round = russianroulette(bet, bullets);
                payout = round.payout;
                if (round.result === "lived" && bullets === 5) special = "nine-lives";
                text = round.result === "lived" ? t("commands.game.russianroulette.lived", bullets, coins(payout - bet)) : t("commands.game.russianroulette.died", coins(bet));
                break;
            }
        }
        const balance = await settle(interaction.user.id, game, bet, payout);
        if (balance === null) {
            await interaction.reply({ content: t("commands.game.notEnough", coins(bet), coins(await getBalance(interaction.user.id))) });
            return;
        }
        if (payout > bet) await bumpStat(interaction.user.id, "wins");
        if (special !== null) await bumpStat(interaction.user.id, special);
        await interaction.reply({ content: `${text}\n${t("commands.game.balance", coins(balance))}` });
    });
