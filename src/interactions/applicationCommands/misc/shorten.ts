import { ApplicationCommandOptionTypes, MessageFlags } from "oceanic.js";
import { APIError, YiffyErrorCodes } from "yiffy";

import { t } from "../../../i18n/index.ts";
import Command from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import Yiffy from "../../../util/req/Yiffy.ts";

const Errors: Partial<Record<number, string>> = {
    [YiffyErrorCodes.SHORTENER_INVALID_URL]: t("commands.shorten.invalidURL"),
    [YiffyErrorCodes.SHORTENER_CODE_IN_USE]: t("commands.shorten.codeInUse"),
    [YiffyErrorCodes.SHORTENER_INVALID_CODE]: t("commands.shorten.invalidCode"),
    [YiffyErrorCodes.SHORTENER_CODE_TOO_LONG]: t("commands.shorten.codeTooLong"),
    [YiffyErrorCodes.SHORTENER_CREATOR_BANNED]: t("commands.shorten.creatorBanned"),
};

export default new Command(import.meta.url, "shorten")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "url").setRequired())
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "code"))
    .setOptionsParser(interaction => ({ url: interaction.data.options.getString("url", true), code: interaction.data.options.getString("code") }))
    .setAck(async function (interaction, { url }) {
        if (!/^https?:\/\//.test(url)) {
            await interaction.reply({ content: t("commands.shorten.invalidURL"), flags: MessageFlags.EPHEMERAL });
            return false;
        }
        return "ephemeral-user";
    })
    .setCooldown(3e3)
    .setExecutor(async function (interaction, { url, code }) {
        try {
            const short = await Yiffy.shortener.create(url, code, `Discord:${interaction.user.id}`);
            await interaction.reply({
                embeds: makeEmbed(true, interaction.user)
                    .setTitle(t("commands.shorten.title"))
                    .setDescription(t("commands.shorten.body", short.code, short.fullURL))
                    .toJSON(true),
            });
        } catch (err) {
            if (!(err instanceof APIError)) throw err;
            await interaction.reply({ content: (err.code === undefined ? undefined : Errors[err.code]) ?? t("common.unknownError", err.message, err.code) });
        }
    });
