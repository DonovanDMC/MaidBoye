import { ApplicationCommandOptionTypes, type Member, type Message, type Role, type User } from "oceanic.js";

import CommandOption from "./cmd/CommandOption.ts";

import type GuildConfig from "../db/Models/GuildConfig.ts";
import type { CommandInteraction, ValidLocation } from "./cmd/Command.ts";

function highestRole(member: Member): number {
    return Math.max(0, ...member.roles.map(id => member.guild.roles.get(id)?.position ?? 0));
}

export function outranks(a: Member, b: Member): boolean {
    if (a.id === a.guild.ownerID) return true;
    if (b.id === b.guild.ownerID) return false;
    return highestRole(a) > highestRole(b);
}

export function aboveRole(member: Member, role: Role): boolean {
    return member.id === member.guild.ownerID || highestRole(member) > role.position;
}

export function unassignable(role: Role): boolean {
    return role.id === role.guildID || role.managed;
}

export function checkTarget(interaction: CommandInteraction<ValidLocation.GUILD>, target: string, member: Member | null, verb: string, { owner = true, bot = true } = {}): string | null {
    if (target === interaction.user.id) return `H-hey! You can't ${verb} yourself..`;
    if (owner && target === interaction.guild.ownerID) return `H-hey! You can't ${verb} the server owner..`;
    if (member === null) return null;
    if (!outranks(interaction.member, member)) return `H-hey! That member's highest role is higher than or as high as your highest role, you cannot ${verb} them..`;
    if (bot && !outranks(interaction.guild.clientMember, member)) return `H-hey! That member's highest role is higher than or as high as my highest role, I cannot ${verb} them..`;
    return null;
}

export const discordTime = (date: Date | number, style = "F"): string => `<t:${Math.floor((typeof date === "number" ? date : date.getTime()) / 1000)}:${style}>`;

export async function dmUser(user: User, gConfig: GuildConfig, interaction: CommandInteraction<ValidLocation.GUILD>, action: string, reason: string, expires?: number): Promise<{ error: Error | null; message: Message | null }> {
    if (user.bot) return { error: null, message: null };
    const lines = [
        `You were ${action} ${interaction.guild.name}${gConfig.settings.dmBlame ? ` by ${interaction.member.mention}` : ""}`,
        `Reason:\n\`\`\`\n${reason}\`\`\``,
    ];
    if (expires !== undefined) lines.push(`Expires: ${expires === 0 ? "**Never**" : discordTime(expires)}`);
    try {
        const message = await (await user.createDM()).createMessage({ allowedMentions: { users: false }, content: lines.join("\n") });
        return { error: null, message };
    } catch (err) {
        return { error: err as Error, message: null };
    }
}

export const dmFailed = (error: Error | null): string => error === null ? "" : `\nFailed To DM Member: \`${error.name}: ${error.message}\``;
export const caseText = (caseID: number, channel: string | null): string => `Case #${caseID}${channel ? ` (<#${channel}>)` : ""}`;

export function durationOptions(verb: string): Array<CommandOption> {
    return [
        new CommandOption(ApplicationCommandOptionTypes.INTEGER, "days").setDescription(`The amount of days the ${verb} will last`).setMinMax(1, 1825),
        new CommandOption(ApplicationCommandOptionTypes.INTEGER, "hours").setDescription(`The amount of hours the ${verb} will last`).setMinMax(1, 23),
        new CommandOption(ApplicationCommandOptionTypes.INTEGER, "minutes").setDescription(`The amount of minutes the ${verb} will last`).setMinMax(1, 59),
    ];
}

export function getDuration(interaction: CommandInteraction): number {
    const get = (name: string): number => interaction.data.options.getInteger(name) ?? 0;
    return (((get("days") * 24) + get("hours")) * 60 + get("minutes")) * 60;
}

export const hideReasonOption = (): CommandOption => new CommandOption(ApplicationCommandOptionTypes.BOOLEAN, "hide-reason").setDescription("If we should hide the reason from non-moderators (permission: MANAGE_GUILD)");
export const deleteHoursOption = (): CommandOption => new CommandOption(ApplicationCommandOptionTypes.INTEGER, "delete-hours").setDescription("The hours of messages that should be deleted").setMinMax(0, 168);
