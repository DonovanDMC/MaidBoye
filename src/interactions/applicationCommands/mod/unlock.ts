import { ApplicationCommandOptionTypes, TextableGuildChannelsWithoutThreadsTypes } from "oceanic.js";

import { ModLogType } from "../../../db/Models/ModLog.ts";
import Redis from "../../../db/Redis.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { deserialize, everyone, isLockable, partlyLocked, setEveryone, unlocked } from "../../../util/Locks.ts";
import { createModLogEntry } from "../../../util/ModLog.ts";
import { truncateWords } from "../../../util/Strings.ts";

export default new Command(import.meta.url, "unlock")
    .setDescription("Undo a lock")
    .setPermissions("user", "KICK_MEMBERS")
    .setPermissions("bot", "MANAGE_CHANNELS")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.CHANNEL, "channel").setDescription("The channel to unlock (default: current channel)").setChannelTypes(TextableGuildChannelsWithoutThreadsTypes))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "reason").setDescription("The reason for unlocking the channel").setMinMax(1, 500))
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
        if (!partlyLocked(current)) {
            await interaction.reply({ content: `H-hey! ${channel.id === interaction.channelID ? "This" : "That"} channel isn't locked..` });
            return;
        }
        const saved = await Redis.get(`lock:${channel.id}`);
        const before = saved === null ? { allow: 0n, deny: 0n } : deserialize(JSON.parse(saved) as [string, string]);
        await setEveryone(channel, unlocked(current, before), `Unlock: ${interaction.user.tag} (${interaction.user.id}) -> ${reason}`);
        await Redis.del(`lock:${channel.id}`);
        const { caseID } = await createModLogEntry(this, { type: ModLogType.UNLOCK, guild: interaction.guild, gConfig, blame: interaction.member, reason, target: channel });
        await interaction.reply({ content: `<#${channel.id}> has been unlocked (case #${caseID})` });
    });
