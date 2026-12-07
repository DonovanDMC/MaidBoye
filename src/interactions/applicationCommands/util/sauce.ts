import { ApplicationCommandOptionTypes } from "oceanic.js";

import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { findSauce, PreCheckError, type SauceMethod, sauceLinks, type SauceResult } from "../../../util/Sauce.ts";
import { track } from "../../../util/Stats.ts";

const HOW: Record<SauceMethod, (score: number) => string> = {
    e621: () => "via direct md5 lookup on e621",
    femboyfans: () => "via direct md5 lookup on FemboyFans",
    yiffy2: () => "via direct md5 lookup on YiffyAPI V2",
    iqdb: score => `via a reverse image search on e621 (simularity: ${score}%)`,
    ffiqdb: score => `via a reverse image search on FemboyFans (simularity: ${score}%)`,
    saucenao: score => `via a reverse image search on saucenao (simularity: ${score}%)`,
};
// discord's message limit, with room for the rest
const MAX_LINKS = 10;

const simularityOption = (): InstanceType<typeof Command.Option> => new Command.Option(ApplicationCommandOptionTypes.INTEGER, "simularity").setDescription("Set the simularity required for a result to be considered").setMinMax(1, 100);

async function run(url: string, simularity: number): Promise<SauceResult | string | null> {
    try {
        return await findSauce(url, simularity);
    } catch (err) {
        if (err instanceof PreCheckError) return err.message;
        throw err;
    }
}

export default new Command(import.meta.url, "sauce")
    .setDescription("Get the sauce for an image")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "url").setDescription("Get the source for a url")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "url").setDescription("The url to source").setRequired())
        .addOption(simularityOption()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "file").setDescription("Get the source for a file")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.ATTACHMENT, "file").setDescription("The file to source").setRequired())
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
            await interaction.reply({ content: "H-hey! That isn't a valid url.." });
            return;
        }
        if (typeof sauce === "string") {
            await interaction.reply({ content: sauce });
            return;
        }
        const tried = `\`${sauce.tried.join("`, `") || "NONE"}\``;
        if (sauce.method === null) {
            if (sauce.rateLimited) {
                track("SAUCE_RATELIMITED", simularity, sauce.tried);
                await interaction.reply({ content: `SauceNAO is ratelimiting us, so we couldn't try SauceNAO, but we tried these instead, and couldn't find anything: ${tried}` });
                return;
            }
            track("SAUCE_FAIL", simularity, sauce.tried);
            await interaction.reply({ content: `We tried our best, but couldn't find anything...\nAttempted Methods: ${tried}\n\nNote: We automatically remove any results with less than 75% simularity to avoid false positives, to set your own thresold, use the \`simularity\` option.` });
            return;
        }
        track("SAUCE_SUCCESS", simularity, sauce.method);
        const links = sauceLinks(sauce);
        const results = links.slice(0, MAX_LINKS).map((link, i) => i === 0 ? link : `<${link}>`);
        if (links.length > MAX_LINKS) results.push(`...and ${links.length - MAX_LINKS} more`);
        await interaction.reply({ content: `We found these sources ${HOW[sauce.method](sauce.score)}\nLookup: <${sauce.url}>\n\nResults:\n${results.join("\n")}` });
    });
