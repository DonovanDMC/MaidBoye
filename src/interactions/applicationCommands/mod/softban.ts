import { ApplicationCommandOptionTypes } from "oceanic.js";

import { ModLogType } from "../../../db/Models/ModLog.ts";
import { t } from "../../../i18n/index.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { caseText, checkTarget, deleteHoursOption, dmFailed, dmUser, hideReasonOption } from "../../../util/Moderation.ts";
import { createModLogEntry } from "../../../util/ModLog.ts";
import { truncateWords } from "../../../util/Strings.ts";

export default new Command(import.meta.url, "softban")
    .setPermissions("user", "BAN_MEMBERS")
    .setPermissions("bot", "BAN_MEMBERS")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setRequired())
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "reason").setMinMax(1, 500))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.BOOLEAN, "dm"))
    .addOption(deleteHoursOption())
    .addOption(hideReasonOption())
    .setOptionsParser(interaction => ({
        member: interaction.data.options.getMember("user") ?? null,
        reason: truncateWords(interaction.data.options.getString("reason") ?? t("common.noReason"), 500),
        dm: interaction.data.options.getBoolean("dm") ?? true,
        deleteSeconds: (interaction.data.options.getInteger("delete-hours") ?? 0) * 3600,
        hideReason: interaction.data.options.getBoolean("hide-reason") ?? false,
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setGuildLookup(true)
    .setExecutor(async function (interaction, { member, reason, dm, deleteSeconds, hideReason }, gConfig) {
        if (member === null) {
            await interaction.reply({ content: t("common.notInServer") });
            return;
        }
        const problem = checkTarget(interaction, member.id, member, t("commands.softban.verb"));
        if (problem !== null) {
            await interaction.reply({ content: problem });
            return;
        }
        const { error, message } = dm ? await dmUser(member.user, gConfig, interaction, t("commands.softban.dmVerb"), reason) : { error: null, message: null };
        try {
            await member.ban({ deleteMessageSeconds: deleteSeconds, reason });
        } catch (err) {
            await message?.delete().catch(() => null);
            await interaction.reply({ allowedMentions: { users: false }, content: t("moderation.failed", t("commands.softban.verb"), member.mention, `${(err as Error).name}: ${(err as Error).message}`) });
            return;
        }
        const unbanError = await interaction.guild.removeBan(member.id, `Softban: ${reason}`).then(() => null, (err: unknown) => err as Error);
        const { caseID, entry } = await createModLogEntry(this, { type: ModLogType.SOFTBAN, guild: interaction.guild, gConfig, blame: interaction.member, reason, target: member, deleteSeconds, hideReason });
        await interaction.reply({
            allowedMentions: { users: false },
            content: t("commands.softban.done", member.mention, reason, caseText(caseID, entry.channelID)) + dmFailed(error) + (unbanError ? t("commands.softban.unbanFailed", `${unbanError.name}: ${unbanError.message}`) : ""),
        });
    });
