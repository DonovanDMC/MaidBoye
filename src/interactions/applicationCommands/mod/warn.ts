import { randomUUID } from "node:crypto";

import { ApplicationCommandOptionTypes } from "oceanic.js";

import { ModLogType } from "../../../db/Models/ModLog.ts";
import UserConfig from "../../../db/Models/UserConfig.ts";
import Warning from "../../../db/Models/Warning.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { caseText, checkTarget, dmFailed, dmUser, hideReasonOption } from "../../../util/Moderation.ts";
import { createModLogEntry } from "../../../util/ModLog.ts";
import { truncateWords } from "../../../util/Strings.ts";

export default new Command(import.meta.url, "warn")
    .setDescription("Warn a user for something they're doing")
    .setPermissions("user", "KICK_MEMBERS")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setDescription("The user to warn").setRequired())
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "reason").setDescription("The reason for warning the user.").setMinMax(1, 500))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.BOOLEAN, "dm").setDescription("If we should attempt to dm the warned user with some info (default: yes)"))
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
        const problem = checkTarget(interaction, member.id, member, "warn", { bot: false });
        if (problem !== null) {
            await interaction.reply({ content: problem });
            return;
        }
        await Promise.all([UserConfig.createIfNotExists(member.id), UserConfig.createIfNotExists(interaction.member.id)]);
        const warning = await Warning.createNext({ id: randomUUID(), guild_id: interaction.guildID, user_id: member.id, blame_id: interaction.member.id, reason });
        const { error } = dm ? await dmUser(member.user, gConfig, interaction, "warned in", reason) : { error: null };
        const { caseID, entry } = await createModLogEntry(this, { type: ModLogType.WARNING, guild: interaction.guild, gConfig, blame: interaction.member, reason, target: member, warningID: warning.id, hideReason });
        await interaction.reply({ allowedMentions: { users: false }, content: `Successfully warned ${member.mention}, ***${reason}*** - ${caseText(caseID, entry.channelID)}${dmFailed(error)}` });
    });
