import { ApplicationCommandOptionTypes } from "oceanic.js";

import Command, { type CommandInteraction, UserCommand, ValidLocation } from "../../../util/cmd/Command.ts";
import { emojis } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { memberFlags, userBadges } from "../../../util/Names.ts";

import type MaidBoye from "../../../Client.ts";
import type { User} from "oceanic.js";

const dot = emojis.default.dot;
const time = (date: Date, style: string): string => `<t:${Math.floor(date.getTime() / 1000)}:${style}>`;
const list = (lines: Array<string>): string => lines.length === 0 ? `${dot} **None**` : lines.map(line => `${dot} ${line}`).join("\n");

async function userInfo(this: MaidBoye, interaction: CommandInteraction<ValidLocation.GUILD>, target: User): Promise<void> {
    // banners only come with a full fetch
    const user = target.banner === undefined ? await this.getUser(target.id, true) ?? target : target;
    const member = interaction.guild.members.get(user.id);
    const badges = userBadges(user);
    const lines = [
        "**General User**:",
        `${dot} Tag: **${user.tag}**`,
        `${dot} ID: **${user.id}**`,
        `${dot} Global Avatar: ${user.avatar ? `[[Link](${user.avatarURL()})]` : "[None]"}`,
        `${dot} Banner: ${user.banner ? `[[Link](${user.bannerURL()!})]` : "[None]"}`,
        `${dot} Creation Date: ${time(user.createdAt, "F")}`,
    ];
    if (member !== undefined) {
        const order = [...interaction.guild.members.values()].sort((a, b) => (a.joinedAt?.getTime() ?? 0) - (b.joinedAt?.getTime() ?? 0));
        const position = order.findIndex(m => m.id === member.id);
        const start = Math.max(0, Math.min(position - 2, order.length - 5));
        const around = order.slice(start, start + 5).map((m, i) => {
            const label = `[#${start + i + 1}]`;
            return `- ${m.id === member.id ? `**${label}**` : label} <@${m.id}> (${m.joinedAt === null ? "Unknown" : time(m.joinedAt, "f")})`;
        });
        const roles = member.roles.map(role => `<@&${role}>`).join(" ");
        lines.push(
            "",
            "**Server Member**:",
            `${dot} Server Avatar: ${member.avatar ? `[[Link](${member.avatarURL()})]` : "[None]"}`,
            `${dot} Join Date: ${member.joinedAt === null ? "Unknown" : time(member.joinedAt, "F")}`,
            `${dot} Roles: ${member.roles.length === 0 ? "**None**" : (roles.length > 1500 ? "**Unable To Display Roles.**" : roles)}`,
            `${dot} Join Info:`,
            ...around,
        );
    }
    lines.push(
        "",
        "**Badges**:",
        list(badges),
        "",
        "**Flags**:",
        list(member === undefined ? [] : memberFlags(member)),
    );
    await interaction.reply(replaceContent({
        embeds: makeEmbed(true, interaction.user).setTitle(`User Info: ${user.tag}`).setThumbnail(user.avatarURL()).setDescription(lines.join("\n")).toJSON(true),
    }));
}

export default new Command(import.meta.url, "uinfo")
    .setDescription("Get information about a user")
    .setCooldown(3e3)
    .setValidLocation(ValidLocation.GUILD)
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setDescription("The user to get info about (none for yourself)"))
    .setOptionsParser(interaction => ({ user: interaction.data.options.getUser("user") ?? interaction.user }))
    .setExecutor(async function (interaction, { user }) {
        await userInfo.call(this, interaction, user);
    });

export const userCommand = new UserCommand(import.meta.url, "User Info")
    .setValidLocation(ValidLocation.GUILD)
    .setExecutor(async function (interaction) {
        await userInfo.call(this, interaction, interaction.data.target as User);
    });
