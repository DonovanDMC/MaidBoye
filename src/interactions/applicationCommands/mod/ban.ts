import { ApplicationCommandOptionTypes } from "oceanic.js";

import { ModLogType } from "../../../db/Models/ModLog.ts";
import { t } from "../../../i18n/index.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { caseText, checkTarget, deleteHoursOption, discordTime, dmFailed, dmUser, durationOptions, getDuration, hideReasonOption } from "../../../util/Moderation.ts";
import { createModLogEntry } from "../../../util/ModLog.ts";
import { truncateWords } from "../../../util/Strings.ts";

export default new Command(import.meta.url, "ban")
    .setPermissions("user", "BAN_MEMBERS")
    .setPermissions("bot", "BAN_MEMBERS")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setRequired())
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "reason").setMinMax(1, 500))
    .addOptions(durationOptions(t("commands.ban.verb")))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.BOOLEAN, "dm"))
    .addOption(deleteHoursOption())
    .addOption(hideReasonOption())
    .setOptionsParser(interaction => ({
        user: interaction.data.options.getUser("user", true),
        reason: truncateWords(interaction.data.options.getString("reason") ?? t("common.noReason"), 500),
        time: getDuration(interaction),
        dm: interaction.data.options.getBoolean("dm") ?? true,
        deleteSeconds: (interaction.data.options.getInteger("delete-hours") ?? 0) * 3600,
        hideReason: interaction.data.options.getBoolean("hide-reason") ?? false,
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setGuildLookup(true)
    .setExecutor(async function (interaction, { user, reason, time, dm, deleteSeconds, hideReason }, gConfig) {
        const member = await this.getMember(interaction.guildID, user.id);
        const problem = checkTarget(interaction, user.id, member, t("commands.ban.verb"));
        if (problem !== null) {
            await interaction.reply({ content: problem });
            return;
        }
        const expires = time === 0 ? 0 : Date.now() + time * 1000;
        // sent first, they usually can't be messaged once they're gone
        const { error, message } = dm ? await dmUser(user, gConfig, interaction, t("commands.ban.dmVerb"), reason, expires) : { error: null, message: null };
        try {
            await interaction.guild.createBan(user.id, { deleteMessageSeconds: deleteSeconds, reason });
        } catch (err) {
            await message?.delete().catch(() => null);
            await interaction.reply({ allowedMentions: { users: false }, content: t("moderation.failed", t("commands.ban.verb"), user.mention, `${(err as Error).name}: ${(err as Error).message}`) });
            return;
        }
        const { caseID, entry } = await createModLogEntry(this, { type: ModLogType.BAN, guild: interaction.guild, gConfig, blame: interaction.member, reason, target: user, time, deleteSeconds, hideReason });
        await interaction.reply({
            allowedMentions: { users: false },
            content: t("commands.ban.done", user.mention, time === 0 ? null : discordTime(expires), reason, caseText(caseID, entry.channelID)) + dmFailed(error),
        });
    });
