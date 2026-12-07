import { ApplicationCommandOptionTypes, TextableGuildChannelsWithoutThreadsTypes } from "oceanic.js";

import { ModLogType } from "../../../db/Models/ModLog.ts";
import Redis from "../../../db/Redis.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { Colors } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { everyone, fullyLocked, isLockable, locked, serialize, setEveryone } from "../../../util/Locks.ts";
import { createModLogEntry } from "../../../util/ModLog.ts";
import { truncateWords } from "../../../util/Strings.ts";

export default new Command(import.meta.url, "lock")
    .setDescription("Block messages in a channel..")
    .setPermissions("user", "MANAGE_CHANNELS")
    .setPermissions("bot", "MANAGE_CHANNELS")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.CHANNEL, "channel").setDescription("The channel to lock (default: current channel)").setChannelTypes(TextableGuildChannelsWithoutThreadsTypes))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "reason").setDescription("The reason for locking the channel").setMinMax(1, 500))
    .setOptionsParser(interaction => ({
        channelID: interaction.data.options.getChannel("channel")?.id ?? interaction.channelID,
        reason: truncateWords(interaction.data.options.getString("reason") ?? "None Provided", 500),
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setGuildLookup(true)
    .setExecutor(async function (interaction, { channelID, reason }, gConfig) {
        const channel = interaction.guild.channels.get(channelID);
        if (!channel || !isLockable(channel)) {
            await interaction.reply({ content: "H-hey! Only text, voice and announcement channels can be locked.." });
            return;
        }
        const current = everyone(channel);
        if (fullyLocked(current)) {
            await interaction.reply({ content: `H-hey! ${channel.id === interaction.channelID ? "This" : "That"} channel is already locked..` });
            return;
        }
        // kept so unlocking puts it back how it was
        await Redis.set(`lock:${channel.id}`, JSON.stringify(serialize(current)));
        await setEveryone(channel, locked(current), `Lock: ${interaction.user.tag} (${interaction.user.id}) -> ${reason}`);
        const { caseID } = await createModLogEntry(this, { type: ModLogType.LOCK, guild: interaction.guild, gConfig, blame: interaction.member, reason, target: channel });
        await interaction.reply({ content: `<#${channel.id}> has been locked (case #${caseID})\n\nNote: Members with the **administrator** permission, and any roles or members that have \`Send Messages\` ticked on in the permission overwrites will still be able to send messages.` });
        await channel.createMessage({
            embeds: makeEmbed(true, interaction.user).setTitle("Channel Locked").setDescription(`This channel has been locked by <@${interaction.user.id}>\nReason: ${reason}`).setColor(Colors.gold).toJSON(true),
        }).catch(() => null);
    });
