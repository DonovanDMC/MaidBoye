import { ApplicationCommandOptionTypes } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { formatCoins, getCurrency } from "../../../util/Economy.ts";

import type { Guild } from "oceanic.js";

const UNICODE = /^[\p{Extended_Pictographic}\p{Regional_Indicator}](?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|\u200D|\uFE0F)*$/u;
const CUSTOM = /^<a?:\w{2,32}:(\d{15,21})>$/;

// other servers' emojis might not show here, so only this server's are allowed
function validEmoji(guild: Guild, emoji: string): boolean {
    const id = CUSTOM.exec(emoji)?.[1];
    return id === undefined ? UNICODE.test(emoji) : guild.emojis.has(id);
}

export default new Command(import.meta.url, "currency")
    .setPermissions("user", "MANAGE_GUILD")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "set")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "name").setMinMax(1, 32))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "emoji").setMinMax(1, 100)))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "reset"))
    .setOptionsParser(interaction => ({
        sub: interaction.data.options.getSubCommand<["set" | "reset"]>(true)[0],
        name: interaction.data.options.getString("name")?.trim(),
        emoji: interaction.data.options.getString("emoji")?.trim(),
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setGuildLookup(true)
    .setExecutor(async function (interaction, { sub, name, emoji }, gConfig) {
        if (sub === "reset") {
            await gConfig.edit({ currency_name: null, currency_emoji: null });
            await interaction.reply({ content: t("commands.currency.reset", formatCoins(100, await getCurrency(interaction.guildID))) });
            return;
        }
        if (!name && !emoji) {
            await interaction.reply({ content: t("commands.currency.nothing") });
            return;
        }
        if (name !== undefined && (name === "" || name.length > 32)) {
            await interaction.reply({ content: t("commands.currency.badName") });
            return;
        }
        if (emoji && !validEmoji(interaction.guild, emoji)) {
            await interaction.reply({ content: t("commands.currency.badEmoji") });
            return;
        }
        await gConfig.edit({ ...(name ? { currency_name: name } : {}), ...(emoji ? { currency_emoji: emoji } : {}) });
        await interaction.reply({ content: t("commands.currency.set", formatCoins(100, await getCurrency(interaction.guildID))), allowedMentions: { users: false, roles: false } });
    });
