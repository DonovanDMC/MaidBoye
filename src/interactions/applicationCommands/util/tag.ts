import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type InteractionContent, type MessageActionRow } from "oceanic.js";

import { MAX_TAGS, type Tag } from "../../../db/Models/GuildConfig.ts";
import Command, { type CommandInteraction, type ComponentInteraction, ValidLocation } from "../../../util/cmd/Command.ts";
import { emojis } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { discordTime } from "../../../util/Moderation.ts";
import State from "../../../util/State.ts";
import { plural, truncateWords } from "../../../util/Strings.ts";

import type MaidBoye from "../../../Client.ts";
import type GuildConfig from "../../../db/Models/GuildConfig.ts";

const PER_PAGE = 10;
const MAX_CONTENT = 750;
const NOT_ALLOWED = "H-hey! You don't have permission to do that..";

// old tags could be made with capitals
export function findTag(gConfig: GuildConfig, name: string): string | undefined {
    const lower = name.trim().toLowerCase();
    return gConfig.tagNames.find(tag => tag.toLowerCase() === lower);
}

async function describeTag(client: MaidBoye, name: string, tag: Tag, position: number, withContent: boolean): Promise<string> {
    const creator = await client.getUser(tag.createdBy);
    const modifier = tag.modifiedBy === null ? null : await client.getUser(tag.modifiedBy);
    return [
        `#${position} - \`${name}\``,
        `Created By: ${creator?.tag ?? `<@${tag.createdBy}>`}`,
        `Created At: ${discordTime(tag.createdAt)}`,
        ...(withContent ? ["Content:", truncateWords(tag.content, MAX_CONTENT)] : []),
        ...(tag.modifiedAt !== null && tag.modifiedBy !== null && tag.previousContent !== null ? [
            "",
            "-- Last Modification --",
            `Modified By: ${modifier === null ? tag.modifiedBy : `**${modifier.tag}** (<@${modifier.id}>)`}`,
            `Modified At: ${discordTime(tag.modifiedAt)}`,
            ...(withContent ? ["Previous Content:", truncateWords(tag.previousContent, MAX_CONTENT)] : []),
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
            .setDescription(descriptions.join("\n\n") || "This server doesn't have any tags.")
            .setFooter(`UwU | Page ${page}/${pages}`)
            .toJSON(true),
        components: new ComponentBuilder<MessageActionRow>()
            .addInteractionButton({ customID: nav(page - 1), disabled: page <= 1, emoji: ComponentBuilder.emojiToPartial(emojis.default.back, "default"), label: "Previous Page", style: ButtonColors.BLURPLE })
            .addInteractionButton({ customID: nav(page + 1), disabled: page >= pages, emoji: ComponentBuilder.emojiToPartial(emojis.default.next, "default"), label: "Next Page", style: ButtonColors.BLURPLE })
            .toJSON(),
    };
}

const nameOption = (description: string, autocomplete = true): InstanceType<typeof Command.Option> => new Command.Option(ApplicationCommandOptionTypes.STRING, "name").setDescription(description).setAutocomplete(autocomplete).setMinMax(1, 50).setRequired();
const contentOption = (description: string): InstanceType<typeof Command.Option> => new Command.Option(ApplicationCommandOptionTypes.STRING, "content").setDescription(description).setMinMax(1, MAX_CONTENT).setRequired();

type TagSub = "create" | "delete" | "get" | "info" | "list" | "modify";

export default new Command(import.meta.url, "tag")
    .setDescription("Manage this server's tags")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "list").setDescription("List this server's tags")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.INTEGER, "page").setDescription("The page of tags to list").setMinMax(1)))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "get").setDescription("Get the contents of a tag")
        .addOption(nameOption("The name of the tag to get")))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "info").setDescription("Get information about a tag")
        .addOption(nameOption("The name of the tag to get information about")))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "create").setDescription("[Management] Create a tag")
        .addOption(nameOption("The name of the tag", false))
        .addOption(contentOption("The content of the tag")))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "modify").setDescription("[Management] Modify a tag")
        .addOption(nameOption("The name of the tag to modify"))
        .addOption(contentOption("The new content of the tag")))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "delete").setDescription("[Management] Delete a tag")
        .addOption(nameOption("The name of the tag to delete")))
    .setOptionsParser(interaction => ({
        sub: interaction.data.options.getSubCommand<[TagSub]>(true)[0],
        name: interaction.data.options.getString("name") ?? "",
        page: interaction.data.options.getInteger("page") ?? 1,
        content: interaction.data.options.getString("content") ?? "",
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck(async (_interaction, { sub }) => sub === "get" || sub === "info" ? "ephemeral-user" : "ephemeral")
    .setGuildLookup(true)
    .setExecutor(async function (interaction, { sub, name, page, content }, gConfig) {
        const manage = interaction.member.permissions.has("MANAGE_MESSAGES");
        const found = findTag(gConfig, name);
        switch (sub) {
            case "list": {
                if (gConfig.tagNames.length === 0) {
                    await interaction.reply({ content: "H-hey! This server doesn't have any tags.." });
                    return;
                }
                const pages = Math.ceil(gConfig.tagNames.length / PER_PAGE);
                if (page > pages) {
                    await interaction.reply({ content: `H-hey! This server only has ${pages} ${plural("page", pages)} of tags..` });
                    return;
                }
                await interaction.reply(await getPage.call(this, interaction, gConfig, page));
                return;
            }
            case "get":
            case "info": {
                if (found === undefined) {
                    await interaction.reply({ content: `H-hey! I couldn't find a tag by the name of "${name}"..` });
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
                        .setTitle(`Tag: ${found}`)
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
                    await interaction.reply({ content: "H-hey! This server already has a tag with that name.." });
                    return;
                }
                const lower = name.trim().toLowerCase();
                const result = await gConfig.createTag(lower, content, interaction.user.id);
                await interaction.reply({
                    content: result === "created" ? `A tag with the name "${lower}" has been created`
                        : result === "exists" ? "H-hey! This server already has a tag with that name.."
                            : `H-hey! This server already has the maximum amount of tags (**${MAX_TAGS}**)..`,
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
                    content: !done ? "H-hey! This server doesnt have a tag with that name.."
                        : sub === "modify" ? `The content of the tag "${found}" has been updated` : `The tag "${found}" has been deleted`,
                });
                return;
            }
        }
    });
