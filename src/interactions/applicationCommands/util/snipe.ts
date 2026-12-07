import { ApplicationCommandOptionTypes, MessageFlags, TextableGuildChannelTypes } from "oceanic.js";

import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { discordTime } from "../../../util/Moderation.ts";
import { quote, takeSnipe } from "../../../util/Snipes.ts";
import { plural, truncateWords } from "../../../util/Strings.ts";

export default new Command(import.meta.url, "snipe")
    .setDescription("Get the last deleted message in a channel")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.CHANNEL, "channel").setDescription("The channel to snipe from").setChannelTypes(TextableGuildChannelTypes))
    .setOptionsParser(interaction => ({
        channel: interaction.data.options.getChannelOption("channel")?.value ?? interaction.channelID,
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("none")
    .setGuildLookup(true)
    .setUserLookup(true)
    .setExecutor(async function (interaction, { channel }, gConfig, uConfig) {
        if (gConfig.settings.snipeDisabled) {
            await interaction.reply({ content: "Snipes are disabled in this server.", flags: MessageFlags.EPHEMERAL });
            return;
        }
        if (uConfig.preferences.disableSnipes) {
            await interaction.reply({ content: "You have disabled sniping your messages, so you cannot snipe others messages.", flags: MessageFlags.EPHEMERAL });
            return;
        }
        const result = await takeSnipe(this, interaction, "delete", channel);
        if (typeof result === "string") {
            await interaction.reply({ content: result, flags: MessageFlags.EPHEMERAL });
            return;
        }
        const { remaining, snipe } = result;
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle("Delete Snipe")
                .setDescription([
                    `From <@${snipe.author}> - Deleted At ${discordTime(snipe.time, "f")}`,
                    quote(truncateWords(snipe.content, 250)),
                    "",
                    ...(snipe.ref === null ? [] : [`Replied Message - <@${snipe.ref.author}>:`, `${quote(truncateWords(snipe.ref.content, 100))} [[Jump](${snipe.ref.link})]`]),
                ].join("\n"))
                .setFooter(`UwU | ${remaining} ${plural("Snipe", remaining)} Remaining`)
                .toJSON(true),
        });
    });
