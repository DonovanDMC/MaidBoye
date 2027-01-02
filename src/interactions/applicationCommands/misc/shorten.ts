import { ApplicationCommandOptionTypes, MessageFlags } from "oceanic.js";
import { APIError, YiffyErrorCodes } from "yiffy";

import { t } from "../../../i18n/index.ts";
import Command from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { getLogger } from "../../../util/Logger.ts";
import Yiffy from "../../../util/req/Yiffy.ts";

// these are problems with the input or the user, the rest are on our side
const UserErrors: Partial<Record<number, string>> = {
    [YiffyErrorCodes.SHORTENER_INVALID_URL]: t("commands.shorten.invalidURL"),
    [YiffyErrorCodes.SHORTENER_CODE_IN_USE]: t("commands.shorten.codeInUse"),
    [YiffyErrorCodes.SHORTENER_INVALID_CODE]: t("commands.shorten.invalidCode"),
    [YiffyErrorCodes.SHORTENER_CODE_TOO_LONG]: t("commands.shorten.codeTooLong"),
    [YiffyErrorCodes.SHORTENER_URL_TOO_LONG]: t("commands.shorten.urlTooLong"),
    [YiffyErrorCodes.SHORTENER_CREATOR_BANNED]: t("commands.shorten.creatorBanned"),
};

const ServiceErrors: Partial<Record<number, string>> = {
    [YiffyErrorCodes.READONLY]: t("commands.shorten.readonly"),
    [YiffyErrorCodes.RATELIMIT_ROUTE]: t("commands.shorten.ratelimited"),
    [YiffyErrorCodes.RATELIMIT_GLOBAL]: t("commands.shorten.ratelimited"),
    [YiffyErrorCodes.IP_BLOCKED]: t("commands.shorten.ipBlocked"),
    [YiffyErrorCodes.INVALID_API_KEY]: t("commands.shorten.invalidKey"),
    [YiffyErrorCodes.INACTIVE_API_KEY]: t("commands.shorten.inactiveKey"),
    [YiffyErrorCodes.DISABLED_API_KEY]: t("commands.shorten.disabledKey"),
    [YiffyErrorCodes.API_KEY_REQUIRED]: t("commands.shorten.missingKey"),
    [YiffyErrorCodes.SERVICE_NO_ACCESS]: t("commands.shorten.noAccess"),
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
            const errorCode = err.code ?? -1;
            if (!(errorCode in UserErrors)) getLogger("shorten").error("Failed to shorten a link:", err);
            await interaction.reply({ content: UserErrors[errorCode] ?? ServiceErrors[errorCode] ?? t("common.unknownError", err.rawMessage ?? err.message, err.code) });
        }
    });
