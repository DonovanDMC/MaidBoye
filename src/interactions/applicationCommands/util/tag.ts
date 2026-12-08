import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type InteractionContent, type MessageActionRow } from "oceanic.js";

import { MAX_TAGS, type Tag } from "../../../db/Models/GuildConfig.ts";
import { t } from "../../../i18n/index.ts";
import Command, { type CommandInteraction, type ComponentInteraction, ValidLocation } from "../../../util/cmd/Command.ts";
import { emojis } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { discordTime } from "../../../util/Moderation.ts";
import State from "../../../util/State.ts";
import { truncateWords } from "../../../util/Strings.ts";

import type MaidBoye from "../../../Client.ts";
import type GuildConfig from "../../../db/Models/GuildConfig.ts";

const PER_PAGE = 10;
const MAX_CONTENT = 750;
const NOT_ALLOWED = t("commands.tag.notAllowed");

// old tags could be made with capitals
export function findTag(gConfig: GuildConfig, name: string): string | undefined {
    const lower = name.trim().toLowerCase();
    return gConfig.tagNames.find(tag => tag.toLowerCase() === lower);
}

async function describeTag(client: MaidBoye, name: string, tag: Tag, position: number, withContent: boolean): Promise<string> {
    const creator = await client.getUser(tag.createdBy);
    const modifier = tag.modifiedBy === null ? null : await client.getUser(tag.modifiedBy);
    return [
        t("commands.tag.info", position, name, creator?.tag ?? `<@${tag.createdBy}>`, discordTime(tag.createdAt)),
        ...(withContent ? [t("commands.tag.content"), truncateWords(tag.content, MAX_CONTENT)] : []),
        ...(tag.modifiedAt !== null && tag.modifiedBy !== null && tag.previousContent !== null ? [
            "",
            t("commands.tag.lastModified"),
            t("commands.tag.modified", modifier === null ? tag.modifiedBy : `**${modifier.tag}** (<@${modifier.id}>)`, discordTime(tag.modifiedAt)),
            ...(withContent ? [t("commands.tag.previousContent"), truncateWords(tag.previousContent, MAX_CONTENT)] : []),
        ] : []),
    ].join("\n");
}

export async function getPage(this: MaidBoye, interaction: CommandInteraction<ValidLocation.GUILD> | ComponentInteraction<ValidLocation.GUILD>, gConfig: GuildConfig, page: number): Promise<InteractionContent> {
    const names = gConfig.tagNames;
    const pages = Math.max(1, Math.ceil(names.length / PER_PAGE));
    page = Math.min(Math.max(page, 1), pages);
    const start = (page - 1) * PER_PAGE;
    const descriptions = await Promise.all(names.slice(start, start + PER_PAGE).map(async (name, i) => describeTag(this, name, gConfig.tags[name]!, start + i + 1, false)));
    const nav = (to: number): string => State.new(interaction.user.id, "tag", "nav").with("page", to).encode();
    return {
        embeds: makeEmbed(true, interaction.user)
            .setDescription(descriptions.join("\n\n") || t("commands.tag.empty"))
            .setFooter(t("common.page", page, pages))
            .toJSON(true),
        components: new ComponentBuilder<MessageActionRow>()
            .addInteractionButton({ customID: nav(page - 1), disabled: page <= 1, emoji: ComponentBuilder.emojiToPartial(emojis.default.back, "default"), label: t("common.buttons.previous"), style: ButtonColors.BLURPLE })
            .addInteractionButton({ customID: nav(page + 1), disabled: page >= pages, emoji: ComponentBuilder.emojiToPartial(emojis.default.next, "default"), label: t("common.buttons.next"), style: ButtonColors.BLURPLE })
            .toJSON(),
    };
}

const nameOption = (autocomplete = true): InstanceType<typeof Command.Option> => new Command.Option(ApplicationCommandOptionTypes.STRING, "name").setAutocomplete(autocomplete).setMinMax(1, 50).setRequired();
const contentOption = (): InstanceType<typeof Command.Option> => new Command.Option(ApplicationCommandOptionTypes.STRING, "content").setMinMax(1, MAX_CONTENT).setRequired();

type TagSub = "create" | "delete" | "get" | "info" | "list" | "modify";

export default new Command(import.meta.url, "tag")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "list")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.INTEGER, "page").setMinMax(1)))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "get")
        .addOption(nameOption()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "info")
        .addOption(nameOption()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "create")
        .addOption(nameOption(false))
        .addOption(contentOption()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "modify")
        .addOption(nameOption())
        .addOption(contentOption()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "delete")
        .addOption(nameOption()))
    .setOptionsParser(interaction => ({
        sub: interaction.data.options.getSubCommand<[TagSub]>(true)[0],
        name: interaction.data.options.getString("name") ?? "",
        page: interaction.data.options.getInteger("page") ?? 1,
        content: interaction.data.options.getString("content") ?? "",
    }))
    .setValidLocation(ValidLocation.GUILD)
    // only staff can change tags, anyone can read them
    .setAudit(["create", "modify", "delete"])
    .setAck(async (_interaction, { sub }) => sub === "get" || sub === "info" ? "ephemeral-user" : "ephemeral")
    .setGuildLookup(true)
    .setExecutor(async function (interaction, { sub, name, page, content }, gConfig) {
        const manage = interaction.member.permissions.has("MANAGE_MESSAGES");
        const found = findTag(gConfig, name);
        switch (sub) {
            case "list": {
                if (gConfig.tagNames.length === 0) {
                    await interaction.reply({ content: t("commands.tag.empty") });
                    return;
                }
                const pages = Math.ceil(gConfig.tagNames.length / PER_PAGE);
                if (page > pages) {
                    await interaction.reply({ content: t("common.onlyPages", pages) });
                    return;
                }
                await interaction.reply(await getPage.call(this, interaction, gConfig, page));
                return;
            }
            case "get":
            case "info": {
                if (found === undefined) {
                    await interaction.reply({ content: t("commands.tag.notFound", name) });
                    return;
                }
                const tag = gConfig.tags[found]!;
                if (sub === "get") {
                    // tag managers might not be allowed to ping everyone
                    await interaction.reply({ allowedMentions: { everyone: false, roles: false }, content: tag.content });
                    return;
                }
                await interaction.reply({
                    embeds: makeEmbed(true, interaction.user)
                        .setTitle(t("commands.tag.title", found))
                        .setDescription(await describeTag(this, found, tag, gConfig.tagNames.indexOf(found) + 1, true))
                        .toJSON(true),
                });
                return;
            }
            case "create": {
                if (!manage) {
                    await interaction.reply({ content: NOT_ALLOWED });
                    return;
                }
                if (found !== undefined) {
                    await interaction.reply({ content: t("commands.tag.exists") });
                    return;
                }
                const lower = name.trim().toLowerCase();
                const result = await gConfig.createTag(lower, content, interaction.user.id);
                await interaction.reply({
                    content: result === "created" ? t("commands.tag.created", lower)
                        : result === "exists" ? t("commands.tag.exists")
                            : t("commands.tag.tooMany", MAX_TAGS),
                });
                return;
            }
            case "modify":
            case "delete": {
                if (!manage) {
                    await interaction.reply({ content: NOT_ALLOWED });
                    return;
                }
                const done = found !== undefined && (sub === "modify" ? await gConfig.modifyTag(found, content, interaction.user.id) : await gConfig.deleteTag(found));
                await interaction.reply({
                    content: !done ? t("commands.tag.missing")
                        : sub === "modify" ? t("commands.tag.modifiedDone", found) : t("commands.tag.deleted", found),
                });
                return;
            }
        }
    });
