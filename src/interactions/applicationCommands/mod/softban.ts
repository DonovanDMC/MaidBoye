import { ApplicationCommandOptionTypes } from "oceanic.js";

import { ModLogType } from "../../../db/Models/ModLog.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { caseText, checkTarget, deleteHoursOption, dmFailed, dmUser, hideReasonOption } from "../../../util/Moderation.ts";
import { createModLogEntry } from "../../../util/ModLog.ts";
import { truncateWords } from "../../../util/Strings.ts";

export default new Command(import.meta.url, "softban")
    .setDescription("Ban someone from this server, then immediately unban them..")
    .setPermissions("user", "BAN_MEMBERS")
    .setPermissions("bot", "BAN_MEMBERS")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setDescription("The user to ban").setRequired())
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "reason").setDescription("The reason for softbanning the user").setMinMax(1, 500))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.BOOLEAN, "dm").setDescription("If we should attempt to dm the banned user with some info (default: yes)"))
    .addOption(deleteHoursOption())
    .addOption(hideReasonOption())
    .setOptionsParser(interaction => ({
        member: interaction.data.options.getMember("user") ?? null,
        reason: truncateWords(interaction.data.options.getString("reason") ?? "None Provided", 500),
        dm: interaction.data.options.getBoolean("dm") ?? true,
        deleteSeconds: (interaction.data.options.getInteger("delete-hours") ?? 0) * 3600,
        hideReason: interaction.data.options.getBoolean("hide-reason") ?? false,
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setGuildLookup(true)
    .setExecutor(async function (interaction, { member, reason, dm, deleteSeconds, hideReason }, gConfig) {
        if (member === null) {
            await interaction.reply({ content: "H-hey! That user isn't in this server.." });
            return;
        }
        const problem = checkTarget(interaction, member.id, member, "softban");
        if (problem !== null) {
            await interaction.reply({ content: problem });
            return;
        }
        const { error, message } = dm ? await dmUser(member.user, gConfig, interaction, "softbanned from", reason) : { error: null, message: null };
        try {
            await member.ban({ deleteMessageSeconds: deleteSeconds, reason });
        } catch (err) {
            await message?.delete().catch(() => null);
            await interaction.reply({ allowedMentions: { users: false }, content: `I-I failed to softban ${member.mention}..\n\`${(err as Error).name}: ${(err as Error).message}\`` });
            return;
        }
        const unbanError = await interaction.guild.removeBan(member.id, `Softban: ${reason}`).then(() => null, (err: unknown) => err as Error);
        const { caseID, entry } = await createModLogEntry(this, { type: ModLogType.SOFTBAN, guild: interaction.guild, gConfig, blame: interaction.member, reason, target: member, deleteSeconds, hideReason });
        await interaction.reply({
            allowedMentions: { users: false },
            content: `Successfully softbanned ${member.mention}, ***${reason}*** - ${caseText(caseID, entry.channelID)}${dmFailed(error)}${unbanError ? `\n**I failed to unban them afterwards, they're still banned:** \`${unbanError.name}: ${unbanError.message}\`` : ""}`,
        });
    });
