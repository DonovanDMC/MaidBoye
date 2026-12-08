import { ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type MessageActionRow, type User } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command, { type CommandInteraction, inGuild, UserCommand } from "../../../util/cmd/Command.ts";
import { Icons } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";

import type MaidBoye from "../../../Client.ts";

async function avatar(this: MaidBoye, interaction: CommandInteraction, user: User): Promise<void> {
    const member = inGuild(interaction) ? interaction.guild.members.get(user.id) : undefined;
    const serverAvatar = member?.avatar ? member : undefined;
    const buttons = new ComponentBuilder<MessageActionRow>();
    if (serverAvatar) buttons.addURLButton({ label: t("commands.avatar.openServer"), url: serverAvatar.avatarURL() }).addURLButton({ label: t("commands.avatar.openGlobal"), url: user.avatarURL() });
    else buttons.addURLButton({ label: t("commands.avatar.openExternally"), url: user.avatarURL() });
    const self = user.id === this.user.id;
    if (self) buttons.addURLButton({ label: t("commands.avatar.openSauce"), url: Icons.botSauce });
    const embed = makeEmbed(true, interaction.user)
        .setTitle(t("commands.avatar.title", user.tag))
        .setImage((serverAvatar ?? user).avatarURL());
    if (self) embed.setDescription(t("commands.avatar.self", Icons.botSauce));
    else if (serverAvatar) embed.setDescription(t("commands.avatar.hasServerAvatar"));
    if (serverAvatar) embed.setThumbnail(user.avatarURL());
    await interaction.reply({ embeds: embed.toJSON(true), components: buttons.toJSON() });
}

export default new Command(import.meta.url, "avatar")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user"))
    .setOptionsParser(interaction => ({ user: interaction.data.options.getUser("user") ?? interaction.user }))
    .setAck("ephemeral-user")
    .setCooldown(3e3)
    .setExecutor(async function (interaction, { user }) {
        await avatar.call(this, interaction, user);
    });

export const userCommand = new UserCommand(import.meta.url, t("commands.avatar.userCommand"))
    .setExecutor(async function (interaction) {
        await avatar.call(this, interaction, interaction.data.target as User);
    });
