import { ApplicationCommandOptionTypes } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { findSauce, PreCheckError, type SauceMethod, sauceLinks, type SauceResult } from "../../../util/Sauce.ts";
import { track } from "../../../util/Stats.ts";

const HOW: Record<SauceMethod, (score: number) => string> = {
    e621: () => t("commands.sauce.how.e621"),
    femboyfans: () => t("commands.sauce.how.femboyfans"),
    yiffy2: () => t("commands.sauce.how.yiffy2"),
    iqdb: score => t("commands.sauce.how.iqdb", score),
    ffiqdb: score => t("commands.sauce.how.ffiqdb", score),
    saucenao: score => t("commands.sauce.how.saucenao", score),
};
// discord's message limit, with room for the rest
const MAX_LINKS = 10;

const simularityOption = (): InstanceType<typeof Command.Option> => new Command.Option(ApplicationCommandOptionTypes.INTEGER, "simularity").setMinMax(1, 100);

async function run(url: string, simularity: number): Promise<SauceResult | string | null> {
    try {
        return await findSauce(url, simularity);
    } catch (err) {
        if (err instanceof PreCheckError) return err.message;
        throw err;
    }
}

export default new Command(import.meta.url, "sauce")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "url")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "url").setRequired())
        .addOption(simularityOption()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "file")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.ATTACHMENT, "file").setRequired())
        .addOption(simularityOption()))
    .setOptionsParser(interaction => ({
        url: interaction.data.options.getString("url") ?? interaction.data.options.getAttachment("file", true).url,
        simularity: interaction.data.options.getInteger("simularity") ?? 75,
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setCooldown(5000)
    .setExecutor(async function (interaction, { url, simularity }) {
        const sauce = await run(url, simularity);
        if (sauce === null) {
            await interaction.reply({ content: t("commands.sauce.badURL") });
            return;
        }
        if (typeof sauce === "string") {
            await interaction.reply({ content: sauce });
            return;
        }
        const tried = `\`${sauce.tried.join("`, `") || t("commands.sauce.none")}\``;
        if (sauce.method === null) {
            if (sauce.rateLimited) {
                track("SAUCE_RATELIMITED", simularity, sauce.tried);
                await interaction.reply({ content: t("commands.sauce.ratelimited", tried) });
                return;
            }
            track("SAUCE_FAIL", simularity, sauce.tried);
            await interaction.reply({ content: t("commands.sauce.notFound", tried) });
            return;
        }
        track("SAUCE_SUCCESS", simularity, sauce.method);
        const links = sauceLinks(sauce);
        const results = links.slice(0, MAX_LINKS).map((link, i) => i === 0 ? link : `<${link}>`);
        if (links.length > MAX_LINKS) results.push(t("commands.sauce.more", links.length - MAX_LINKS));
        await interaction.reply({ content: t("commands.sauce.found", HOW[sauce.method](sauce.score), sauce.url, results.join("\n")) });
    });
