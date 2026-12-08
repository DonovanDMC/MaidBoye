import { ApplicationCommandOptionTypes, TextableGuildChannelsWithoutThreadsTypes } from "oceanic.js";

import { ModLogType } from "../../../db/Models/ModLog.ts";
import Redis from "../../../db/Redis.ts";
import { t } from "../../../i18n/index.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { deserialize, everyone, isLockable, partlyLocked, setEveryone, unlocked } from "../../../util/Locks.ts";
import { createModLogEntry } from "../../../util/ModLog.ts";
import { truncateWords } from "../../../util/Strings.ts";

export default new Command(import.meta.url, "unlock")
    .setPermissions("user", "KICK_MEMBERS")
    .setPermissions("bot", "MANAGE_CHANNELS")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.CHANNEL, "channel").setChannelTypes(TextableGuildChannelsWithoutThreadsTypes))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "reason").setMinMax(1, 500))
    .setOptionsParser(interaction => ({
        channelID: interaction.data.options.getChannel("channel")?.id ?? interaction.channelID,
        reason: truncateWords(interaction.data.options.getString("reason") ?? t("common.noReason"), 500),
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setGuildLookup(true)
    .setExecutor(async function (interaction, { channelID, reason }, gConfig) {
        const channel = interaction.guild.channels.get(channelID);
        if (!channel || !isLockable(channel)) {
            await interaction.reply({ content: t("commands.lock.wrongType") });
            return;
        }
        const current = everyone(channel);
        if (!partlyLocked(current)) {
            await interaction.reply({ content: t("commands.unlock.notLocked", channel.id === interaction.channelID) });
            return;
        }
        const saved = await Redis.get(`lock:${channel.id}`);
        const before = saved === null ? { allow: 0n, deny: 0n } : deserialize(JSON.parse(saved) as [string, string]);
        await setEveryone(channel, unlocked(current, before), `Unlock: ${interaction.user.tag} (${interaction.user.id}) -> ${reason}`);
        await Redis.del(`lock:${channel.id}`);
        const { caseID } = await createModLogEntry(this, { type: ModLogType.UNLOCK, guild: interaction.guild, gConfig, blame: interaction.member, reason, target: channel });
        await interaction.reply({ content: t("commands.unlock.done", channel.id, caseID) });
    });
