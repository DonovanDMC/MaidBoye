import { ApplicationCommandOptionTypes, ChannelTypes, type PermissionName, type StageChannel, type VoiceChannel } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";

const VOICE = [ChannelTypes.GUILD_VOICE, ChannelTypes.GUILD_STAGE_VOICE];
const PERMS: Array<PermissionName> = ["CONNECT", "MOVE_MEMBERS"];

export default new Command(import.meta.url, "moveall")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.CHANNEL, "old-channel").setChannelTypes(VOICE).setRequired())
    .addOption(new Command.Option(ApplicationCommandOptionTypes.CHANNEL, "new-channel").setChannelTypes(VOICE).setRequired())
    .setOptionsParser(interaction => ({
        oldChannel: interaction.data.options.getCompleteChannel<VoiceChannel | StageChannel>("old-channel", true),
        newChannel: interaction.data.options.getCompleteChannel<VoiceChannel | StageChannel>("new-channel", true),
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setExecutor(async function (interaction, { oldChannel, newChannel }) {
        if (oldChannel.id === newChannel.id) {
            await interaction.reply({ content: t("commands.moveall.same") });
            return;
        }
        const members = [...oldChannel.voiceMembers.values()];
        if (members.length === 0) {
            await interaction.reply({ content: t("commands.moveall.empty", oldChannel.id) });
            return;
        }
        for (const [channel, direction] of [[oldChannel, t("commands.moveall.from")], [newChannel, t("commands.moveall.to")]] as const) {
            const missingUser = PERMS.find(perm => !channel.permissionsOf(interaction.member).has(perm));
            if (missingUser) {
                await interaction.reply({ content: t("commands.moveall.youMissing", direction, missingUser) });
                return;
            }
            const missingBot = PERMS.find(perm => !channel.permissionsOf(this.user.id).has(perm));
            if (missingBot) {
                await interaction.reply({ content: t("commands.moveall.meMissing", direction, missingBot) });
                return;
            }
        }
        let moved = 0;
        for (const member of members) {
            // someone leaving partway through shouldn't stop the rest
            await member.edit({ channelID: newChannel.id, reason: `MoveAll: ${interaction.user.tag} (${interaction.user.id})` }).then(() => moved++, () => null);
        }
        const failed = members.length - moved;
        await interaction.reply({ content: t("commands.moveall.done", moved, oldChannel.id, newChannel.id, failed) });
    });
