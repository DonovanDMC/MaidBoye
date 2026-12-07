import { ApplicationCommandOptionTypes, MessageFlags } from "oceanic.js";
import { APIError, YiffyErrorCodes } from "yiffy";

import Command from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import Yiffy from "../../../util/req/Yiffy.ts";

const Errors: Partial<Record<number, string>> = {
    [YiffyErrorCodes.SHORTENER_INVALID_URL]: "H-hey! That url was invalid..",
    [YiffyErrorCodes.SHORTENER_CODE_IN_USE]: "H-hey! That code is already in use..",
    [YiffyErrorCodes.SHORTENER_INVALID_CODE]: "H-hey! That code has characters that can't be used..",
    [YiffyErrorCodes.SHORTENER_CODE_TOO_LONG]: "H-hey! That code is too long..",
};

export default new Command(import.meta.url, "shorten")
    .setDescription("Shorten a url, using our shortener: yiff.rocks")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "url").setDescription("The url to shorten").setRequired())
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "code").setDescription("The short code to use (none for random)"))
    .setOptionsParser(interaction => ({ url: interaction.data.options.getString("url", true), code: interaction.data.options.getString("code") }))
    .setAck(async function (interaction, { url }) {
        if (!/^https?:\/\//.test(url)) {
            await interaction.reply({ content: "H-hey! That wasn't a valid url..", flags: MessageFlags.EPHEMERAL });
            return false;
        }
        return "ephemeral-user";
    })
    .setCooldown(3e3)
    .setExecutor(async function (interaction, { url, code }) {
        try {
            const short = await Yiffy.shortener.create(url, code, `Discord:${interaction.user.id}`, false);
            await interaction.reply({
                embeds: makeEmbed(true, interaction.user)
                    .setTitle("URL Shortened")
                    .setDescription(`Code: \`${short.code}\`\nShort URL: [${short.fullURL}](${short.fullURL})`)
                    .toJSON(true),
            });
        } catch (err) {
            if (!(err instanceof APIError)) throw err;
            await interaction.reply({ content: (err.code === undefined ? undefined : Errors[err.code]) ?? `Our api returned an unknown error.. \`${err.message}\` (${err.code ?? "no error code"})` });
        }
    });
