import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type InteractionContent, type Member, type Message, type MessageActionRow, type User } from "oceanic.js";

import ModLog, { ModLogType } from "../../../db/Models/ModLog.ts";
import Strike from "../../../db/Models/Strike.ts";
import Warning from "../../../db/Models/Warning.ts";
import Command, { MessageCommand, UserCommand, ValidLocation } from "../../../util/cmd/Command.ts";
import { emojis } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { discordTime } from "../../../util/Moderation.ts";
import State from "../../../util/State.ts";
import { plural, truncateWords } from "../../../util/Strings.ts";

import type MaidBoye from "../../../Client.ts";

export type Section = "menu" | "mod" | "strikes" | "warnings";
const PER_PAGE = 5;
const WARNING_TYPES = new Set([ModLogType.WARNING, ModLogType.DELETE_WARNING, ModLogType.CLEAR_WARNINGS]);

const nav = (viewer: string, target: string, section: Section, page?: number): string => {
    const state = State.new(viewer, "inspect", "nav").with("target", target).with("section", section);
    return (page === undefined ? state : state.with("page", page)).encode();
};

async function moderationEntries(guild: string, user: string): Promise<Array<ModLog>> {
    return (await ModLog.getForUser(guild, user, "DESC")).filter(entry => !WARNING_TYPES.has(entry.type));
}

async function blameText(client: MaidBoye, id: string | null): Promise<string> {
    const blame = await client.getUser(id ?? client.user.id);
    return blame === null ? `\`${id}\`` : `<@${blame.id}> (\`${blame.tag}\`)`;
}

function pageButtons(viewer: string, target: string, section: Section, page: number, pages: number): Array<MessageActionRow> {
    return new ComponentBuilder<MessageActionRow>()
        .addInteractionButton({ customID: nav(viewer, target, section, page - 1), disabled: page <= 1, emoji: ComponentBuilder.emojiToPartial(emojis.default.back, "default"), label: "Previous Page", style: ButtonColors.BLURPLE })
        .addInteractionButton({ customID: nav(viewer, target, "menu"), emoji: ComponentBuilder.emojiToPartial(emojis.default.home, "default"), label: "Home", style: ButtonColors.BLURPLE })
        .addInteractionButton({ customID: nav(viewer, target, section, page + 1), disabled: page >= pages, emoji: ComponentBuilder.emojiToPartial(emojis.default.next, "default"), label: "Next Page", style: ButtonColors.BLURPLE })
        .toJSON();
}

export async function inspectSection(client: MaidBoye, viewer: Member, user: User, section: Section, page = 1): Promise<InteractionContent> {
    const guild = viewer.guild.id;
    const embed = makeEmbed(true, viewer.user);
    switch (section) {
        case "menu": {
            const [strikes, warnings, entries] = await Promise.all([Strike.getForUser(guild, user.id, "DESC"), Warning.getForUser(guild, user.id, "DESC"), moderationEntries(guild, user.id)]);
            const recent = (date: Date | undefined): string => date === undefined ? "**Never**" : discordTime(date, "R");
            return replaceContent({
                embeds: embed.setTitle(`Inspection: ${user.tag}`).setDescription([
                    `Total Strikes: **${strikes.reduce((a, b) => a + b.amount, 0)}**`,
                    `Total Moderation Entries: **${entries.length}**`,
                    `Total Warnings: **${warnings.length}**`,
                    "",
                    `Most Recent Strike: ${recent(strikes[0]?.createdAt)}`,
                    `Most Recent Moderation Entry: ${recent(entries[0]?.createdAt)}`,
                    `Most Recent Warning: ${recent(warnings[0]?.createdAt)}`,
                ].join("\n")).toJSON(true),
                components: new ComponentBuilder<MessageActionRow>()
                    .addInteractionButton({ customID: nav(viewer.id, user.id, "strikes", 1), label: "Strike History", style: ButtonColors.BLURPLE })
                    .addInteractionButton({ customID: nav(viewer.id, user.id, "mod", 1), label: "Moderation History", style: ButtonColors.BLURPLE })
                    .addInteractionButton({ customID: nav(viewer.id, user.id, "warnings", 1), label: "Warning History", style: ButtonColors.BLURPLE })
                    .toJSON(),
            });
        }
        case "strikes": {
            const strikes = await Strike.getForUser(guild, user.id, "DESC");
            const pages = Math.max(1, Math.ceil(strikes.length / PER_PAGE));
            page = Math.min(Math.max(page, 1), pages);
            const lines = strikes.slice((page - 1) * PER_PAGE, page * PER_PAGE).map(entry => `**${entry.amount}** ${plural("Strike", entry.amount)} [type: **${entry.typeName.toLowerCase()}**] added by ${entry.blameID === null ? "**Unknown**" : `<@${entry.blameID}>`} on ${discordTime(entry.createdAt, "f")}`);
            return replaceContent({
                embeds: embed.setTitle(`Strike History: ${user.tag}`).setDescription(lines.length === 0 ? "This user has no strike history." : lines.join("\n")).setFooter(strikes.length === 0 ? "UwU" : `UwU | Page ${page}/${pages}`).toJSON(true),
                components: pageButtons(viewer.id, user.id, section, page, pages),
            });
        }
        case "mod": {
            const entries = await moderationEntries(guild, user.id);
            const pages = Math.max(1, Math.ceil(entries.length / PER_PAGE));
            page = Math.min(Math.max(page, 1), pages);
            const lines = await Promise.all(entries.slice((page - 1) * PER_PAGE, page * PER_PAGE).map(async entry => [
                `Case: **#${entry.caseID}**`,
                `Type: **${entry.typeName}**`,
                `Blame: ${await blameText(client, entry.blameID)}`,
                `Reason: ${entry.shouldShowReasonFor(viewer) ? truncateWords(entry.reason ?? "None Provided", 100) : "**[HIDDEN]**"}`,
                `Date Created: ${discordTime(entry.createdAt, "f")}`,
            ].join("\n")));
            return replaceContent({
                embeds: embed.setTitle(`Moderation History: ${user.tag}`).setDescription(lines.length === 0 ? "This user has no moderation history." : lines.join("\n\n")).setFooter(entries.length === 0 ? "UwU" : `UwU | Page ${page}/${pages}`).toJSON(true),
                components: pageButtons(viewer.id, user.id, section, page, pages),
            });
        }
        case "warnings": {
            const { logs, warnings } = await ModLog.getWarningsForUser(guild, user.id, "DESC");
            const pages = Math.max(1, Math.ceil(warnings.length / PER_PAGE));
            page = Math.min(Math.max(page, 1), pages);
            const start = (page - 1) * PER_PAGE;
            const lines = await Promise.all(warnings.slice(start, start + PER_PAGE).map(async (warning, i) => [
                `**#${warning.warningID}**`,
                `Blame: ${await blameText(client, warning.blameID)}`,
                `Reason: ${logs[start + i]!.shouldShowReasonFor(viewer) ? truncateWords(warning.reason, 100) : "**[HIDDEN]**"}`,
                `Date Created: ${discordTime(warning.createdAt, "f")}`,
            ].join("\n")));
            return replaceContent({
                embeds: embed.setTitle(`Warning History: ${user.tag}`).setDescription(lines.length === 0 ? "This user has no warning history." : lines.join("\n\n")).setFooter(warnings.length === 0 ? "UwU" : `UwU | Page ${page}/${pages}`).toJSON(true),
                components: pageButtons(viewer.id, user.id, section, page, pages),
            });
        }
    }
}

export default new Command(import.meta.url, "inspect")
    .setDescription("Get the moderation info of a user.")
    .setPermissions("user", "KICK_MEMBERS")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "member").setDescription("The user to inspect.").setRequired())
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "section").setDescription("The section to open.").setChoices([
        { name: "Strike History", value: "strikes" },
        { name: "Moderation History", value: "mod" },
        { name: "Warning History", value: "warnings" },
    ]))
    .setAck("ephemeral")
    .setValidLocation(ValidLocation.GUILD)
    .setOptionsParser(interaction => ({
        user: interaction.data.options.getUser("member", true),
        section: interaction.data.options.getString<Section>("section") ?? "menu",
    }))
    .setExecutor(async function (interaction, { user, section }) {
        await interaction.reply(await inspectSection(this, interaction.member, user, section));
    });

export const userCommand = new UserCommand(import.meta.url, "Inspect User")
    .setPermissions("user", "KICK_MEMBERS")
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setExecutor(async function (interaction) {
        await interaction.reply(await inspectSection(this, interaction.member, interaction.data.target as User, "menu"));
    });

export const messageCommand = new MessageCommand(import.meta.url, "Inspect Author")
    .setPermissions("user", "KICK_MEMBERS")
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setExecutor(async function (interaction) {
        await interaction.reply(await inspectSection(this, interaction.member, (interaction.data.target as Message).author, "menu"));
    });
