import { ApplicationCommandOptionTypes, MessageFlags, TextableGuildChannelTypes } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { discordTime } from "../../../util/Moderation.ts";
import { takeSnipe } from "../../../util/Snipes.ts";
import { truncateWords } from "../../../util/Strings.ts";

export default new Command(import.meta.url, "editsnipe")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.CHANNEL, "channel").setChannelTypes(TextableGuildChannelTypes))
    .setOptionsParser(interaction => ({
        channel: interaction.data.options.getChannelOption("channel")?.value ?? interaction.channelID,
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("none")
    .setGuildLookup(true)
    .setUserLookup(true)
    .setExecutor(async function (interaction, { channel }, gConfig, uConfig) {
        if (gConfig.settings.snipeDisabled) {
            await interaction.reply({ content: t("commands.snipe.disabled"), flags: MessageFlags.EPHEMERAL });
            return;
        }
        if (uConfig.preferences.disableSnipes) {
            await interaction.reply({ content: t("commands.snipe.selfDisabled"), flags: MessageFlags.EPHEMERAL });
            return;
        }
        const result = await takeSnipe(this, interaction, "edit", channel);
        if (typeof result === "string") {
            await interaction.reply({ content: result, flags: MessageFlags.EPHEMERAL });
            return;
        }
        const { remaining, snipe } = result;
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle(t("commands.editsnipe.title"))
                .setDescription(t("commands.editsnipe.body", snipe.author, discordTime(snipe.time, "R"), truncateWords(snipe.oldContent, 250), truncateWords(snipe.newContent, 250)))
                .setFooter(t("commands.snipe.footer", remaining))
                .toJSON(true),
        });
    });
