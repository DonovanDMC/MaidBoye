import { ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type MessageActionRow, type User } from "oceanic.js";

import Command, { type CommandInteraction, inGuild, UserCommand } from "../../../util/cmd/Command.ts";
import { Icons } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";

import type MaidBoye from "../../../Client.ts";

async function avatar(this: MaidBoye, interaction: CommandInteraction, user: User): Promise<void> {
    const member = inGuild(interaction) ? interaction.guild.members.get(user.id) : undefined;
    const serverAvatar = member?.avatar ? member : undefined;
    const buttons = new ComponentBuilder<MessageActionRow>();
    if (serverAvatar) buttons.addURLButton({ label: "Open Server", url: serverAvatar.avatarURL() }).addURLButton({ label: "Open Global", url: user.avatarURL() });
    else buttons.addURLButton({ label: "Open Externally", url: user.avatarURL() });
    const self = user.id === this.user.id;
    if (self) buttons.addURLButton({ label: "Open Sauce", url: Icons.botSauce });
    const embed = makeEmbed(true, interaction.user)
        .setTitle(`Avatar of ${user.tag}`)
        .setImage((serverAvatar ?? user).avatarURL());
    if (self) embed.setDescription(`If you want to see the full version of my avatar, you can see it [here](${Icons.botSauce}).`);
    else if (serverAvatar) embed.setDescription("The user's global avatar is in the top right.");
    if (serverAvatar) embed.setThumbnail(user.avatarURL());
    await interaction.reply({ embeds: embed.toJSON(true), components: buttons.toJSON() });
}

export default new Command(import.meta.url, "avatar")
    .setDescription("Get someone's avatar..")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setDescription("The user to get the avatar of"))
    .setOptionsParser(interaction => ({ user: interaction.data.options.getUser("user") ?? interaction.user }))
    .setAck("ephemeral-user")
    .setCooldown(3e3)
    .setExecutor(async function (interaction, { user }) {
        await avatar.call(this, interaction, user);
    });

export const userCommand = new UserCommand(import.meta.url, "Avatar")
    .setExecutor(async function (interaction) {
        await avatar.call(this, interaction, interaction.data.target as User);
    });
