import { ApplicationCommandOptionTypes, TextableGuildChannelsWithoutThreadsTypes } from "oceanic.js";

import { ModLogType } from "../../../db/Models/ModLog.ts";
import Redis from "../../../db/Redis.ts";
import { t } from "../../../i18n/index.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { Colors } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { everyone, fullyLocked, isLockable, locked, serialize, setEveryone } from "../../../util/Locks.ts";
import { createModLogEntry } from "../../../util/ModLog.ts";
import { truncateWords } from "../../../util/Strings.ts";

export default new Command(import.meta.url, "lock")
    .setPermissions("user", "MANAGE_CHANNELS")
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
        if (fullyLocked(current)) {
            await interaction.reply({ content: t("commands.lock.already", channel.id === interaction.channelID) });
            return;
        }
        // kept so unlocking puts it back how it was
        await Redis.set(`lock:${channel.id}`, JSON.stringify(serialize(current)));
        await setEveryone(channel, locked(current), `Lock: ${interaction.user.tag} (${interaction.user.id}) -> ${reason}`);
        const { caseID } = await createModLogEntry(this, { type: ModLogType.LOCK, guild: interaction.guild, gConfig, blame: interaction.member, reason, target: channel });
        await interaction.reply({ content: t("commands.lock.done", channel.id, caseID, t("moderation.lockNote")) });
        await channel.createMessage({
            embeds: makeEmbed(true, interaction.user).setTitle(t("commands.lock.title")).setDescription(t("commands.lock.body", interaction.user.id, reason)).setColor(Colors.gold).toJSON(true),
        }).catch(() => null);
    });
