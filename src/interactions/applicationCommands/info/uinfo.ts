import { ApplicationCommandOptionTypes } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command, { type CommandInteraction, UserCommand, ValidLocation } from "../../../util/cmd/Command.ts";
import { emojis } from "../../../util/Constants.ts";
import { voterBadges } from "../../../util/Economy.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { memberFlags, userBadges } from "../../../util/Names.ts";

import type MaidBoye from "../../../Client.ts";
import type { User} from "oceanic.js";

const dot = emojis.default.dot;
const time = (date: Date, style: string): string => `<t:${Math.floor(date.getTime() / 1000)}:${style}>`;
const list = (lines: Array<string>): string => lines.length === 0 ? `${dot} **${t("common.none")}**` : lines.map(line => `${dot} ${line}`).join("\n");

async function userInfo(this: MaidBoye, interaction: CommandInteraction<ValidLocation.GUILD>, target: User): Promise<void> {
    // banners only come with a full fetch
    const user = target.banner === undefined ? await this.getUser(target.id, true) ?? target : target;
    const member = interaction.guild.members.get(user.id);
    const badges = [...userBadges(user), ...(await voterBadges(user.id)).map(([emoji, name]) => `${emoji} ${name}`)];
    const lines = [
        `**${t("commands.uinfo.headings.user")}**:`,
        `${dot} ${t("commands.uinfo.labels.tag")}: **${user.tag}**`,
        `${dot} ${t("commands.uinfo.labels.id")}: **${user.id}**`,
        `${dot} ${t("commands.uinfo.labels.avatar")}: ${user.avatar ? `[[${t("commands.uinfo.labels.link")}](${user.avatarURL()})]` : `[${t("common.none")}]`}`,
        `${dot} ${t("commands.uinfo.labels.banner")}: ${user.banner ? `[[${t("commands.uinfo.labels.link")}](${user.bannerURL()!})]` : `[${t("common.none")}]`}`,
        `${dot} ${t("commands.uinfo.labels.created")}: ${time(user.createdAt, "F")}`,
    ];
    if (member !== undefined) {
        const order = [...interaction.guild.members.values()].sort((a, b) => (a.joinedAt?.getTime() ?? 0) - (b.joinedAt?.getTime() ?? 0));
        const position = order.findIndex(m => m.id === member.id);
        const start = Math.max(0, Math.min(position - 2, order.length - 5));
        const around = order.slice(start, start + 5).map((m, i) => {
            const label = `[#${start + i + 1}]`;
            return `- ${m.id === member.id ? `**${label}**` : label} <@${m.id}> (${m.joinedAt === null ? t("commands.uinfo.labels.unknown") : time(m.joinedAt, "f")})`;
        });
        const roles = member.roles.map(role => `<@&${role}>`).join(" ");
        lines.push(
            "",
            `**${t("commands.uinfo.headings.member")}**:`,
            `${dot} ${t("commands.uinfo.labels.serverAvatar")}: ${member.avatar ? `[[${t("commands.uinfo.labels.link")}](${member.avatarURL()})]` : `[${t("common.none")}]`}`,
            `${dot} ${t("commands.uinfo.labels.joined")}: ${member.joinedAt === null ? t("commands.uinfo.labels.unknown") : time(member.joinedAt, "F")}`,
            `${dot} ${t("commands.uinfo.labels.roles")}: ${member.roles.length === 0 ? `**${t("common.none")}**` : (roles.length > 1500 ? `**${t("commands.uinfo.labels.tooManyRoles")}**` : roles)}`,
            `${dot} ${t("commands.uinfo.labels.joinOrder")}:`,
            ...around,
        );
    }
    lines.push(
        "",
        `**${t("commands.uinfo.headings.badges")}**:`,
        list(badges),
        "",
        `**${t("commands.uinfo.headings.flags")}**:`,
        list(member === undefined ? [] : memberFlags(member)),
    );
    await interaction.reply(replaceContent({
        embeds: makeEmbed(true, interaction.user).setTitle(t("commands.uinfo.title", user.tag)).setThumbnail(user.avatarURL()).setDescription(lines.join("\n")).toJSON(true),
    }));
}

export default new Command(import.meta.url, "uinfo")
    .setCooldown(3e3)
    .setValidLocation(ValidLocation.GUILD)
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user"))
    .setOptionsParser(interaction => ({ user: interaction.data.options.getUser("user") ?? interaction.user }))
    .setExecutor(async function (interaction, { user }) {
        await userInfo.call(this, interaction, user);
    });

export const userCommand = new UserCommand(import.meta.url, t("commands.uinfo.userCommand"))
    .setValidLocation(ValidLocation.GUILD)
    .setExecutor(async function (interaction) {
        await userInfo.call(this, interaction, interaction.data.target as User);
    });
