import { ApplicationCommandOptionTypes } from "oceanic.js";

import { ModLogType } from "../../../db/Models/ModLog.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { caseText, checkTarget, dmFailed, dmUser, hideReasonOption } from "../../../util/Moderation.ts";
import { createModLogEntry } from "../../../util/ModLog.ts";
import { truncateWords } from "../../../util/Strings.ts";

export default new Command(import.meta.url, "kick")
    .setDescription("Forcefully remove someone from this server..")
    .setPermissions("user", "KICK_MEMBERS")
    .setPermissions("bot", "KICK_MEMBERS")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setDescription("The user to kick").setRequired())
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "reason").setDescription("The reason for kicking the user").setMinMax(1, 500))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.BOOLEAN, "dm").setDescription("If we should attempt to dm the kicked user with some info (default: yes)"))
    .addOption(hideReasonOption())
    .setOptionsParser(interaction => ({
        member: interaction.data.options.getMember("user") ?? null,
        reason: truncateWords(interaction.data.options.getString("reason") ?? "None Provided", 500),
        dm: interaction.data.options.getBoolean("dm") ?? true,
        hideReason: interaction.data.options.getBoolean("hide-reason") ?? false,
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setGuildLookup(true)
    .setExecutor(async function (interaction, { member, reason, dm, hideReason }, gConfig) {
        if (member === null) {
            await interaction.reply({ content: "H-hey! That user isn't in this server.." });
            return;
        }
        const problem = checkTarget(interaction, member.id, member, "kick");
        if (problem !== null) {
            await interaction.reply({ content: problem });
            return;
        }
        const { error, message } = dm ? await dmUser(member.user, gConfig, interaction, "kicked from", reason) : { error: null, message: null };
        try {
            await member.kick(reason);
        } catch (err) {
            await message?.delete().catch(() => null);
            await interaction.reply({ allowedMentions: { users: false }, content: `I-I failed to kick ${member.mention}..\n\`${(err as Error).name}: ${(err as Error).message}\`` });
            return;
        }
        const { caseID, entry } = await createModLogEntry(this, { type: ModLogType.KICK, guild: interaction.guild, gConfig, blame: interaction.member, reason, target: member, hideReason });
        await interaction.reply({ allowedMentions: { users: false }, content: `Successfully kicked ${member.mention}, ***${reason}*** - ${caseText(caseID, entry.channelID)}${dmFailed(error)}` });
    });
