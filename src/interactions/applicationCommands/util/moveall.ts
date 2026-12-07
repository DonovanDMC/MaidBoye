import { ApplicationCommandOptionTypes, ChannelTypes, type PermissionName, type StageChannel, type VoiceChannel } from "oceanic.js";

import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { plural } from "../../../util/Strings.ts";

const VOICE = [ChannelTypes.GUILD_VOICE, ChannelTypes.GUILD_STAGE_VOICE];
const PERMS: Array<PermissionName> = ["CONNECT", "MOVE_MEMBERS"];

export default new Command(import.meta.url, "moveall")
    .setDescription("move all voice members from one channel to another")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.CHANNEL, "old-channel").setDescription("The channel to move users from").setChannelTypes(VOICE).setRequired())
    .addOption(new Command.Option(ApplicationCommandOptionTypes.CHANNEL, "new-channel").setDescription("The channel to move users to").setChannelTypes(VOICE).setRequired())
    .setOptionsParser(interaction => ({
        oldChannel: interaction.data.options.getCompleteChannel<VoiceChannel | StageChannel>("old-channel", true),
        newChannel: interaction.data.options.getCompleteChannel<VoiceChannel | StageChannel>("new-channel", true),
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setExecutor(async function (interaction, { oldChannel, newChannel }) {
        if (oldChannel.id === newChannel.id) {
            await interaction.reply({ content: "H-hey! Those are the same channel.." });
            return;
        }
        const members = [...oldChannel.voiceMembers.values()];
        if (members.length === 0) {
            await interaction.reply({ content: `H-hey! There aren't any users in <#${oldChannel.id}> to move..` });
            return;
        }
        for (const [channel, direction] of [[oldChannel, "from"], [newChannel, "to"]] as const) {
            const missingUser = PERMS.find(perm => !channel.permissionsOf(interaction.member).has(perm));
            if (missingUser) {
                await interaction.reply({ content: `H-hey! You must have access to join the channel you're moving people ${direction}.. You're missing **${missingUser}**` });
                return;
            }
            const missingBot = PERMS.find(perm => !channel.permissionsOf(this.user.id).has(perm));
            if (missingBot) {
                await interaction.reply({ content: `H-hey! I do not have access to the channel you wanted to move people ${direction}.. I'm missing **${missingBot}**` });
                return;
            }
        }
        let moved = 0;
        for (const member of members) {
            // someone leaving partway through shouldn't stop the rest
            await member.edit({ channelID: newChannel.id, reason: `MoveAll: ${interaction.user.tag} (${interaction.user.id})` }).then(() => moved++, () => null);
        }
        const failed = members.length - moved;
        await interaction.reply({ content: `Moved **${moved}** ${plural("user", moved)} from <#${oldChannel.id}> to <#${newChannel.id}>${failed === 0 ? "" : `, **${failed}** couldn't be moved`}` });
    });
