import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type InteractionContent, type Member, type Message, type MessageActionRow, type User } from "oceanic.js";

import ModLog, { ModLogType } from "../../../db/Models/ModLog.ts";
import Strike from "../../../db/Models/Strike.ts";
import Warning from "../../../db/Models/Warning.ts";
import { t } from "../../../i18n/index.ts";
import Command, { MessageCommand, UserCommand, ValidLocation } from "../../../util/cmd/Command.ts";
import { emojis } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { discordTime } from "../../../util/Moderation.ts";
import State from "../../../util/State.ts";
import { truncateWords } from "../../../util/Strings.ts";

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
        .addInteractionButton({ customID: nav(viewer, target, section, page - 1), disabled: page <= 1, emoji: ComponentBuilder.emojiToPartial(emojis.default.back, "default"), label: t("common.buttons.previous"), style: ButtonColors.BLURPLE })
        .addInteractionButton({ customID: nav(viewer, target, "menu"), emoji: ComponentBuilder.emojiToPartial(emojis.default.home, "default"), label: t("commands.inspect.home"), style: ButtonColors.BLURPLE })
        .addInteractionButton({ customID: nav(viewer, target, section, page + 1), disabled: page >= pages, emoji: ComponentBuilder.emojiToPartial(emojis.default.next, "default"), label: t("common.buttons.next"), style: ButtonColors.BLURPLE })
        .toJSON();
}

export async function inspectSection(client: MaidBoye, viewer: Member, user: User, section: Section, page = 1): Promise<InteractionContent> {
    const guild = viewer.guild.id;
    const embed = makeEmbed(true, viewer.user);
    switch (section) {
        case "menu": {
            const [strikes, warnings, entries] = await Promise.all([Strike.getForUser(guild, user.id, "DESC"), Warning.getForUser(guild, user.id, "DESC"), moderationEntries(guild, user.id)]);
            const recent = (date: Date | undefined): string => date === undefined ? t("commands.inspect.never") : discordTime(date, "R");
            return replaceContent({
                embeds: embed.setTitle(t("commands.inspect.menuTitle", user.tag)).setDescription(t("commands.inspect.menu",
                    strikes.reduce((a, b) => a + b.amount, 0),
                    entries.length,
                    warnings.length,
                    recent(strikes[0]?.createdAt),
                    recent(entries[0]?.createdAt),
                    recent(warnings[0]?.createdAt),
                )).toJSON(true),
                components: new ComponentBuilder<MessageActionRow>()
                    .addInteractionButton({ customID: nav(viewer.id, user.id, "strikes", 1), label: t("commands.inspect.sections.strikes"), style: ButtonColors.BLURPLE })
                    .addInteractionButton({ customID: nav(viewer.id, user.id, "mod", 1), label: t("commands.inspect.sections.mod"), style: ButtonColors.BLURPLE })
                    .addInteractionButton({ customID: nav(viewer.id, user.id, "warnings", 1), label: t("commands.inspect.sections.warnings"), style: ButtonColors.BLURPLE })
                    .toJSON(),
            });
        }
        case "strikes": {
            const strikes = await Strike.getForUser(guild, user.id, "DESC");
            const pages = Math.max(1, Math.ceil(strikes.length / PER_PAGE));
            page = Math.min(Math.max(page, 1), pages);
            const lines = strikes.slice((page - 1) * PER_PAGE, page * PER_PAGE).map(entry => t("commands.inspect.strikeLine", entry.amount, entry.typeName.toLowerCase(), entry.blameID === null ? t("commands.inspect.unknown") : `<@${entry.blameID}>`, discordTime(entry.createdAt, "f")));
            return replaceContent({
                embeds: embed.setTitle(t("commands.inspect.strikesTitle", user.tag)).setDescription(lines.length === 0 ? t("commands.inspect.noStrikes") : lines.join("\n")).setFooter(strikes.length === 0 ? "UwU" : t("commands.inspect.footer", page, pages)).toJSON(true),
                components: pageButtons(viewer.id, user.id, section, page, pages),
            });
        }
        case "mod": {
            const entries = await moderationEntries(guild, user.id);
            const pages = Math.max(1, Math.ceil(entries.length / PER_PAGE));
            page = Math.min(Math.max(page, 1), pages);
            const lines = await Promise.all(entries.slice((page - 1) * PER_PAGE, page * PER_PAGE).map(async entry => t("commands.inspect.entry",
                entry.caseID,
                entry.typeName,
                await blameText(client, entry.blameID),
                entry.shouldShowReasonFor(viewer) ? truncateWords(entry.reason ?? t("common.noReason"), 100) : t("moderation.hidden"),
                discordTime(entry.createdAt, "f"),
            )));
            return replaceContent({
                embeds: embed.setTitle(t("commands.inspect.modTitle", user.tag)).setDescription(lines.length === 0 ? t("commands.inspect.noMod") : lines.join("\n\n")).setFooter(entries.length === 0 ? "UwU" : t("commands.inspect.footer", page, pages)).toJSON(true),
                components: pageButtons(viewer.id, user.id, section, page, pages),
            });
        }
        case "warnings": {
            const { logs, warnings } = await ModLog.getWarningsForUser(guild, user.id, "DESC");
            const pages = Math.max(1, Math.ceil(warnings.length / PER_PAGE));
            page = Math.min(Math.max(page, 1), pages);
            const start = (page - 1) * PER_PAGE;
            const lines = await Promise.all(warnings.slice(start, start + PER_PAGE).map(async (warning, i) => t("commands.inspect.warning",
                warning.warningID,
                await blameText(client, warning.blameID),
                logs[start + i]!.shouldShowReasonFor(viewer) ? truncateWords(warning.reason, 100) : t("moderation.hidden"),
                discordTime(warning.createdAt, "f"),
            )));
            return replaceContent({
                embeds: embed.setTitle(t("commands.inspect.warningsTitle", user.tag)).setDescription(lines.length === 0 ? t("commands.inspect.noWarnings") : lines.join("\n\n")).setFooter(warnings.length === 0 ? "UwU" : t("commands.inspect.footer", page, pages)).toJSON(true),
                components: pageButtons(viewer.id, user.id, section, page, pages),
            });
        }
    }
}

export default new Command(import.meta.url, "inspect")
    .setPermissions("user", "KICK_MEMBERS")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "member").setRequired())
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "section").setChoices([
        { name: t("commands.inspect.sections.strikes"), value: "strikes" },
        { name: t("commands.inspect.sections.mod"), value: "mod" },
        { name: t("commands.inspect.sections.warnings"), value: "warnings" },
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

export const userCommand = new UserCommand(import.meta.url, t("commands.inspect.userCommand"))
    .setPermissions("user", "KICK_MEMBERS")
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setExecutor(async function (interaction) {
        await interaction.reply(await inspectSection(this, interaction.member, interaction.data.target as User, "menu"));
    });

export const messageCommand = new MessageCommand(import.meta.url, t("commands.inspect.messageCommand"))
    .setPermissions("user", "KICK_MEMBERS")
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setExecutor(async function (interaction) {
        await interaction.reply(await inspectSection(this, interaction.member, (interaction.data.target as Message).author, "menu"));
    });
