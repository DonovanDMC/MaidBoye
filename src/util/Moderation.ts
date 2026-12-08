import { ApplicationCommandOptionTypes, type Member, type Message, type Role, type User } from "oceanic.js";

import { t } from "../i18n/index.ts";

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
    if (target === interaction.user.id) return t("moderation.self", verb);
    if (owner && target === interaction.guild.ownerID) return t("moderation.owner", verb);
    if (member === null) return null;
    if (!outranks(interaction.member, member)) return t("moderation.outranksYou", verb);
    if (bot && !outranks(interaction.guild.clientMember, member)) return t("moderation.outranksMe", verb);
    return null;
}

export const discordTime = (date: Date | number, style = "F"): string => `<t:${Math.floor((typeof date === "number" ? date : date.getTime()) / 1000)}:${style}>`;

export async function dmUser(user: User, gConfig: GuildConfig, interaction: CommandInteraction<ValidLocation.GUILD>, action: string, reason: string, expires?: number): Promise<{ error: Error | null; message: Message | null }> {
    if (user.bot) return { error: null, message: null };
    const lines = [
        t("moderation.dm.action", action, interaction.guild.name, gConfig.settings.dmBlame ? interaction.member.mention : null),
        t("moderation.dm.reason", reason),
    ];
    if (expires !== undefined) lines.push(t("moderation.dm.expires", expires === 0 ? null : discordTime(expires)));
    try {
        const message = await (await user.createDM()).createMessage({ allowedMentions: { users: false }, content: lines.join("\n") });
        return { error: null, message };
    } catch (err) {
        return { error: err as Error, message: null };
    }
}

export const dmFailed = (error: Error | null): string => error === null ? "" : t("moderation.dm.failed", `${error.name}: ${error.message}`);
export const caseText = (caseID: number, channel: string | null): string => t("moderation.caseText", caseID, channel === "" ? null : channel);

export function durationOptions(verb: string): Array<CommandOption> {
    return [
        new CommandOption(ApplicationCommandOptionTypes.INTEGER, "days").setDescription(t("moderation.duration.days", verb)).setMinMax(1, 1825),
        new CommandOption(ApplicationCommandOptionTypes.INTEGER, "hours").setDescription(t("moderation.duration.hours", verb)).setMinMax(1, 23),
        new CommandOption(ApplicationCommandOptionTypes.INTEGER, "minutes").setDescription(t("moderation.duration.minutes", verb)).setMinMax(1, 59),
    ];
}

export function getDuration(interaction: CommandInteraction): number {
    const get = (name: string): number => interaction.data.options.getInteger(name) ?? 0;
    return (((get("days") * 24) + get("hours")) * 60 + get("minutes")) * 60;
}

export const hideReasonOption = (): CommandOption => new CommandOption(ApplicationCommandOptionTypes.BOOLEAN, "hide-reason").setDescription(t("moderation.options.hideReason"));
export const deleteHoursOption = (): CommandOption => new CommandOption(ApplicationCommandOptionTypes.INTEGER, "delete-hours").setDescription(t("moderation.options.deleteHours")).setMinMax(0, 168);
