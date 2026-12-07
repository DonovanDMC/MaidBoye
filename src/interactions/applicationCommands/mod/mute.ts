import { ApplicationCommandOptionTypes } from "oceanic.js";

import { ModLogType } from "../../../db/Models/ModLog.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { caseText, checkTarget, discordTime, dmFailed, dmUser, durationOptions, getDuration, hideReasonOption } from "../../../util/Moderation.ts";
import { createModLogEntry } from "../../../util/ModLog.ts";
import { truncateWords } from "../../../util/Strings.ts";
import { initialTimeout } from "../../../util/TimedModeration.ts";

export default new Command(import.meta.url, "mute")
    .setDescription("Mute someone in this server..")
    .setPermissions("user", "MODERATE_MEMBERS")
    .setPermissions("bot", "MODERATE_MEMBERS")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setDescription("The user to mute").setRequired())
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "reason").setDescription("The reason for muting the user").setMinMax(1, 500))
    .addOptions(durationOptions("mute"))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.BOOLEAN, "dm").setDescription("If we should attempt to dm the muted user with some info (default: yes)"))
    .addOption(hideReasonOption())
    .setOptionsParser(interaction => ({
        member: interaction.data.options.getMember("user") ?? null,
        reason: truncateWords(interaction.data.options.getString("reason") ?? "None Provided", 500),
        time: getDuration(interaction),
        dm: interaction.data.options.getBoolean("dm") ?? true,
        hideReason: interaction.data.options.getBoolean("hide-reason") ?? false,
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setGuildLookup(true)
    .setExecutor(async function (interaction, { member, reason, time, dm, hideReason }, gConfig) {
        if (member === null) {
            await interaction.reply({ content: "H-hey! That user isn't in this server.." });
            return;
        }
        const problem = checkTarget(interaction, member.id, member, "mute");
        if (problem !== null) {
            await interaction.reply({ content: problem });
            return;
        }
        // a timeout that ran out is still set until something changes it
        if (member.communicationDisabledUntil !== null && member.communicationDisabledUntil.getTime() > Date.now()) {
            await interaction.reply({ content: "H-hey! That member is already muted.." });
            return;
        }
        try {
            await member.edit({ communicationDisabledUntil: initialTimeout(time).toISOString(), reason });
        } catch (err) {
            await interaction.reply({ allowedMentions: { users: false }, content: `I-I failed to mute ${member.mention}..\n\`${(err as Error).name}: ${(err as Error).message}\`` });
            return;
        }
        const expires = time === 0 ? 0 : Date.now() + time * 1000;
        const { error } = dm ? await dmUser(member.user, gConfig, interaction, "muted in", reason, expires) : { error: null };
        const { caseID, entry } = await createModLogEntry(this, { type: ModLogType.MUTE, guild: interaction.guild, gConfig, blame: interaction.member, reason, target: member, time, hideReason });
        await interaction.reply({
            allowedMentions: { users: false },
            content: `${time === 0 ? `Successfully permanently muted ${member.mention}` : `Successfully muted ${member.mention} until ${discordTime(expires)}`}, ***${reason}*** - ${caseText(caseID, entry.channelID)}${dmFailed(error)}`,
        });
    });
