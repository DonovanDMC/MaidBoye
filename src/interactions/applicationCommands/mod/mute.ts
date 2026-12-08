import { ApplicationCommandOptionTypes } from "oceanic.js";

import { ModLogType } from "../../../db/Models/ModLog.ts";
import { t } from "../../../i18n/index.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { caseText, checkTarget, discordTime, dmFailed, dmUser, durationOptions, getDuration, hideReasonOption } from "../../../util/Moderation.ts";
import { createModLogEntry } from "../../../util/ModLog.ts";
import { truncateWords } from "../../../util/Strings.ts";
import { initialTimeout } from "../../../util/TimedModeration.ts";

export default new Command(import.meta.url, "mute")
    .setPermissions("user", "MODERATE_MEMBERS")
    .setPermissions("bot", "MODERATE_MEMBERS")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setRequired())
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "reason").setMinMax(1, 500))
    .addOptions(durationOptions(t("commands.mute.verb")))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.BOOLEAN, "dm"))
    .addOption(hideReasonOption())
    .setOptionsParser(interaction => ({
        member: interaction.data.options.getMember("user") ?? null,
        reason: truncateWords(interaction.data.options.getString("reason") ?? t("common.noReason"), 500),
        time: getDuration(interaction),
        dm: interaction.data.options.getBoolean("dm") ?? true,
        hideReason: interaction.data.options.getBoolean("hide-reason") ?? false,
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setGuildLookup(true)
    .setExecutor(async function (interaction, { member, reason, time, dm, hideReason }, gConfig) {
        if (member === null) {
            await interaction.reply({ content: t("common.notInServer") });
            return;
        }
        const problem = checkTarget(interaction, member.id, member, t("commands.mute.verb"));
        if (problem !== null) {
            await interaction.reply({ content: problem });
            return;
        }
        // a timeout that ran out is still set until something changes it
        if (member.communicationDisabledUntil !== null && member.communicationDisabledUntil.getTime() > Date.now()) {
            await interaction.reply({ content: t("commands.mute.already") });
            return;
        }
        try {
            await member.edit({ communicationDisabledUntil: initialTimeout(time).toISOString(), reason });
        } catch (err) {
            await interaction.reply({ allowedMentions: { users: false }, content: t("moderation.failed", t("commands.mute.verb"), member.mention, `${(err as Error).name}: ${(err as Error).message}`) });
            return;
        }
        const expires = time === 0 ? 0 : Date.now() + time * 1000;
        const { error } = dm ? await dmUser(member.user, gConfig, interaction, t("commands.mute.dmVerb"), reason, expires) : { error: null };
        const { caseID, entry } = await createModLogEntry(this, { type: ModLogType.MUTE, guild: interaction.guild, gConfig, blame: interaction.member, reason, target: member, time, hideReason });
        await interaction.reply({
            allowedMentions: { users: false },
            content: t("commands.mute.done", member.mention, time === 0 ? null : discordTime(expires), reason, caseText(caseID, entry.channelID)) + dmFailed(error),
        });
    });
