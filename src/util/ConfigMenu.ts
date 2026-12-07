import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, ComponentTypes, type InteractionContent, type MessageActionRow, type User } from "oceanic.js";

import GuildConfig from "../db/Models/GuildConfig.ts";
import UserConfig from "../db/Models/UserConfig.ts";

import CommandOption from "./cmd/CommandOption.ts";
import { Colors, E621ThumbnailTypes, emojis, YiffTypes } from "./Constants.ts";
import { makeEmbed } from "./Embeds.ts";
import { defineComponent } from "./interactions/Handlers.ts";
import { replaceContent } from "./Messages.ts";
import State from "./State.ts";
import { ucwords } from "./Strings.ts";

import type { CommandInteraction, ComponentInteraction, ValidLocation } from "./cmd/Command.ts";
import type { ApplicationCommandOptions } from "oceanic.js";

interface Choice { emoji?: [emoji: string, type: "custom" | "default"]; label: string; value: string }
export type ConfigOption<C> = {
    description: string;
    emoji: [emoji: string, type: "custom" | "default"];
    name: string;
    short?: string;
} & (
    | { get: (config: C) => boolean; set: (config: C, value: boolean) => Promise<unknown>; type: "boolean"; yesNo: boolean }
    | { choices: Array<Choice>; get: (config: C) => string; set: (config: C, value: string) => Promise<unknown>; type: "choice" }
);

export interface ConfigMenu<C> {
    command: "preferences" | "settings";
    get: (interaction: ComponentInteraction) => Promise<C>;
    key: "preference" | "setting";
    options: Array<ConfigOption<C>>;
    title: string;
}

const PER_PAGE = 3;
const dot = emojis.default.dot;

export const slug = (option: { name: string }): string => option.name.toLowerCase().replaceAll(/\s/g, "-");
const pageCount = (menu: { options: Array<unknown> }): number => Math.ceil(menu.options.length / PER_PAGE);

function formatValue<C>(option: ConfigOption<C>, value: boolean | string): string {
    if (option.type === "choice") return `\`${option.choices.find(choice => choice.value === value)?.label ?? String(value)}\``;
    return `\`${option.yesNo ? (value ? "Yes" : "No") : (value ? "Enabled" : "Disabled")}\``;
}

function validValues<C>(option: ConfigOption<C>): string {
    if (option.type === "choice") return option.choices.map(choice => `\`${choice.value}\``).join(", ");
    return option.yesNo ? "`yes` or `no`" : "`enabled` or `disabled`";
}

const exitButton = (user: string): Parameters<ComponentBuilder["addInteractionButton"]>[0] => ({ customID: State.exit(user), emoji: ComponentBuilder.emojiToPartial(emojis.default.x, "default"), label: "Exit", style: ButtonColors.RED });

export function commandOptions<C>(menu: ConfigMenu<C>): Array<ApplicationCommandOptions> {
    return menu.options.map((option) => {
        const value = new CommandOption(option.type === "boolean" ? ApplicationCommandOptionTypes.BOOLEAN : ApplicationCommandOptionTypes.STRING, "value")
            .setDescription("the value to use");
        if (option.type === "choice") value.setChoices(option.choices.map(choice => ({ name: choice.label, value: choice.value })));
        return new CommandOption(ApplicationCommandOptionTypes.SUB_COMMAND, slug(option)).setDescription(option.description).addOption(value).finalizeOption();
    });
}

export function menuPage<C>(menu: ConfigMenu<C>, page: number, config: C, user: User): InteractionContent {
    const options = menu.options.slice(page * PER_PAGE, (page + 1) * PER_PAGE);
    return replaceContent({
        embeds: makeEmbed(true, user)
            .setTitle(menu.title)
            .setDescription(options.map(option => [
                `${option.emoji[0]} **${option.name}**`,
                `${dot} Current Value: ${formatValue(option, option.get(config))}`,
                `${dot} Valid Values: ${validValues(option)}`,
                `${dot} Description: ${option.description}`,
                "",
            ].join("\n")))
            .setFooter(`UwU | Page ${page + 1}/${pageCount(menu)}`)
            .toJSON(true),
        components: new ComponentBuilder<MessageActionRow>()
            .addInteractionButton({ customID: State.new(user.id, menu.command, "nav").with("dir", 0).with("page", page).encode(), emoji: ComponentBuilder.emojiToPartial(emojis.default.back, "default"), label: "Previous", style: ButtonColors.BLURPLE })
            .addInteractionButton({ customID: State.new(user.id, menu.command, "nav").with("dir", 1).with("page", page).encode(), emoji: ComponentBuilder.emojiToPartial(emojis.default.next, "default"), label: "Next", style: ButtonColors.BLURPLE })
            .addInteractionButton({ ...exitButton(user.id), style: ButtonColors.BLURPLE })
            .addSelectMenu({
                customID: State.new(user.id, menu.command, "configure").encode(),
                maxValues: 1,
                minValues: 1,
                options: options.map(option => ({ label: option.name, value: slug(option), description: option.short ?? option.description, emoji: ComponentBuilder.emojiToPartial(...option.emoji) })),
                placeholder: `Select A ${ucwords(menu.key)} To Configure`,
                type: ComponentTypes.STRING_SELECT,
            })
            .toJSON(),
    });
}

export function optionPage<C>(menu: ConfigMenu<C>, id: number, config: C, user: User): InteractionContent {
    const option = menu.options[id]!;
    const current = option.get(config);
    const builder = new ComponentBuilder<MessageActionRow>(2)
        .addInteractionButton({ customID: State.new(user.id, menu.command, "menu").with("page", Math.floor(id / PER_PAGE)).encode(), emoji: ComponentBuilder.emojiToPartial(emojis.default.back, "default"), label: "Back", style: ButtonColors.BLURPLE })
        .addInteractionButton(exitButton(user.id));
    if (option.type === "boolean") {
        const pick = (value: number): string => State.new(user.id, menu.command, "pick").with(menu.key, id).with("value", value).encode();
        builder
            .addInteractionButton({ customID: pick(1), disabled: current === true, emoji: ComponentBuilder.emojiToPartial(emojis.shared.greenTick, "custom"), label: option.yesNo ? "Yes" : "Enabled", style: ButtonColors.GREEN })
            .addInteractionButton({ customID: pick(0), disabled: current === false, emoji: ComponentBuilder.emojiToPartial(emojis.shared.redTick, "custom"), label: option.yesNo ? "No" : "Disabled", style: ButtonColors.RED });
    } else {
        builder.addSelectMenu({
            customID: State.new(user.id, menu.command, "pick", 2).with(menu.key, id).encode(),
            maxValues: 1,
            minValues: 1,
            options: option.choices.map(choice => ({ label: choice.label, value: choice.value, emoji: choice.emoji ? ComponentBuilder.emojiToPartial(...choice.emoji) : undefined, default: choice.value === current })),
            placeholder: "Select An Option",
            type: ComponentTypes.STRING_SELECT,
        });
    }
    return replaceContent({
        embeds: makeEmbed(true, user).setTitle(`${menu.title}: ${option.name}`).setDescription(`Please select an option from below.\nCurrent Value: ${formatValue(option, current)}`).toJSON(true),
        components: builder.toJSON(),
    });
}

export async function setOption<C>(menu: ConfigMenu<C>, id: number, config: C, user: User, value: boolean | string): Promise<InteractionContent> {
    const option = menu.options[id]!;
    const back = new ComponentBuilder<MessageActionRow>(2)
        .addInteractionButton({ customID: State.new(user.id, menu.command, "open").with(menu.key, id).encode(), emoji: ComponentBuilder.emojiToPartial(emojis.default.back, "default"), label: "Back", style: ButtonColors.BLURPLE })
        .addInteractionButton(exitButton(user.id))
        .toJSON();
    if (option.get(config) === value) {
        return replaceContent({
            embeds: makeEmbed(true, user).setTitle(`${menu.title}: ${option.name}`).setDescription(`**${option.name}** is already set to ${formatValue(option, value)}.`).setColor(Colors.red).toJSON(true),
            components: back,
        });
    }
    if (option.type === "boolean") await option.set(config, Boolean(value));
    else await option.set(config, String(value));
    return replaceContent({ content: `**${option.name}** has been updated to ${formatValue(option, value)}.`, components: back });
}

export async function handleCommand<C>(menu: ConfigMenu<C>, interaction: CommandInteraction, config: C): Promise<void> {
    const [name] = interaction.data.options.getSubCommand(true);
    const id = menu.options.findIndex(option => slug(option) === name);
    if (id === -1) throw new Error(`Unknown ${menu.key} "${name}"`);
    const value = menu.options[id]!.type === "boolean" ? interaction.data.options.getBoolean("value") : interaction.data.options.getString("value");
    await interaction.reply(value === undefined ? optionPage(menu, id, config, interaction.user) : await setOption(menu, id, config, interaction.user, value));
}

export function menuComponent<C>(menu: ConfigMenu<C>, action: "configure" | "menu" | "nav" | "open" | "pick"): ReturnType<typeof defineComponent<ValidLocation, Record<string, number | string | null | undefined>>> {
    return defineComponent<ValidLocation, Record<string, number | string | null | undefined>>({
        command: menu.command,
        action,
        async handle(interaction, data) {
            const config = await menu.get(interaction);
            const id = Number(data[menu.key]);
            switch (action) {
                case "menu":
                case "nav": {
                    const count = pageCount(menu);
                    const page = action === "menu" ? Number(data.page) : Number(data.page) + (data.dir === 1 ? 1 : -1);
                    await interaction.editParent(menuPage(menu, ((page % count) + count) % count, config, interaction.user));
                    break;
                }
                case "configure": {
                    const name = "values" in interaction.data ? interaction.data.values.getStrings()[0] : undefined;
                    const index = menu.options.findIndex(option => slug(option) === name);
                    if (index === -1) throw new Error(`Unknown ${menu.key} "${name ?? "none"}"`);
                    await interaction.editParent(optionPage(menu, index, config, interaction.user));
                    break;
                }
                case "open": {
                    if (menu.options[id] === undefined) throw new Error(`Unknown ${menu.key} id ${id}`);
                    await interaction.editParent(optionPage(menu, id, config, interaction.user));
                    break;
                }
                case "pick": {
                    const option = menu.options[id];
                    if (option === undefined) throw new Error(`Unknown ${menu.key} id ${id}`);
                    let value: boolean | string | undefined;
                    if (option.type === "boolean") value = Boolean(data.value);
                    else {
                        value = "values" in interaction.data ? interaction.data.values.getStrings()[0] : undefined;
                        // gif thumbnails were dropped, they've been treated as image since
                        if (value === "gif") value = "image";
                        if (!option.choices.some(choice => choice.value === value)) throw new Error(`Invalid value for ${menu.key} "${option.name}": ${String(value)}`);
                    }
                    await interaction.editParent(await setOption(menu, id, config, interaction.user, value!));
                    break;
                }
            }
        },
    });
}

export const Preferences: ConfigMenu<UserConfig> = {
    command: "preferences",
    key: "preference",
    title: "User Preferences",
    get: async interaction => UserConfig.get(interaction.user.id),
    // file name order, which the buttons' ids use
    options: [
        {
            name: "Default Yiff Type",
            description: "The default yiff type for the `yiff` command. This overrides server settings.",
            short: "The default yiff type for the `yiff` command.",
            emoji: [emojis.shared.yiff, "custom"],
            type: "choice",
            choices: YiffTypes.map(type => ({ label: ucwords(type), value: type })),
            get: config => config.preferences.defaultYiffType,
            set: async (config, value) => config.setDefaultYiffType(value as typeof YiffTypes[number]),
        },
        {
            name: "Disable Marriage Requests",
            description: "Disable people requesting to marry you. You can still send marriage requests.",
            short: "Disable people requesting to marry you.",
            emoji: [emojis.default.pencil, "default"],
            type: "boolean",
            yesNo: true,
            get: config => config.preferences.disableMarriageRequests,
            set: async (config, value) => config.setPreference("DISABLE_MARRIAGE_REQUESTS", value),
        },
        {
            name: "Disable Snipes",
            description: "Disable sniping your edited/deleted messages. If you enable this, you cannot snipe others messages.",
            short: "Disable sniping your edited/deleted messages.",
            emoji: [emojis.default.pencil, "default"],
            type: "boolean",
            yesNo: true,
            get: config => config.preferences.disableSnipes,
            set: async (config, value) => config.setPreference("DISABLE_SNIPES", value),
        },
        {
            name: "Disable Vote DMs",
            description: "Stop me from thanking you in your DMs when you vote for me.",
            short: "Stop the thank you DMs when you vote.",
            emoji: [emojis.default.pencil, "default"],
            type: "boolean",
            yesNo: true,
            get: config => config.preferences.disableVoteDMs,
            set: async (config, value) => config.setPreference("DISABLE_VOTE_DMS", value),
        },
        {
            name: "E621 No Flash",
            description: "Hide flash posts in the e621 command",
            emoji: [emojis.shared.gif, "custom"],
            type: "boolean",
            yesNo: false,
            get: config => config.preferences.e621NoFlash,
            set: async (config, value) => config.setPreference("E621_NO_FLASH", value),
        },
        {
            name: "E621 No Video",
            description: "Hide video posts in the e621 command",
            emoji: [emojis.shared.gif, "custom"],
            type: "boolean",
            yesNo: false,
            get: config => config.preferences.e621NoVideo,
            set: async (config, value) => config.setPreference("E621_NO_VIDEO", value),
        },
        {
            name: "E621 Thumbnail Type",
            description: "The thumbnail type for webm posts in the `e621` command. This overrides server settings.",
            short: "The thumbnail type for e621 webm posts.",
            emoji: [emojis.shared.thumbnail, "custom"],
            type: "choice",
            choices: E621ThumbnailTypes.map(type => ({ label: ucwords(type), value: type, emoji: type === "image" ? [emojis.shared.thumbnail, "custom"] : [emojis.default.x, "default"] })),
            get: config => config.preferences.e621ThumbnailType,
            set: async (config, value) => config.setE621ThumbnailType(value as typeof E621ThumbnailTypes[number]),
        },
        {
            name: "Ephemeral",
            description: "Make most command responses sent to you ephemeral (only visible to you).",
            short: "Make most command responses sent to you ephemeral.",
            emoji: [emojis.preferences.ephemeral, "custom"],
            type: "boolean",
            yesNo: false,
            get: config => config.preferences.ephemeral,
            set: async (config, value) => config.setPreference("EPHEMERAL", value),
        },
    ],
};

export const Settings: ConfigMenu<GuildConfig> = {
    command: "settings",
    key: "setting",
    title: "Server Settings",
    get: async interaction => GuildConfig.get(interaction.guildID!),
    options: [
        {
            name: "Auto Link Sourcing",
            description: "if linked images should be auto sourced (includes non prefixed messages)",
            short: "if linked images should be auto sourced",
            emoji: [emojis.default.tada, "default"],
            type: "boolean",
            yesNo: false,
            get: config => config.settings.autoSourcing,
            set: async (config, value) => config.setSetting("AUTO_SOURCING", value),
        },
        {
            name: "Command Images",
            description: "if we should display images on some `fun` commands",
            emoji: [emojis.shared.thumbnail, "custom"],
            type: "boolean",
            yesNo: false,
            get: config => config.settings.commandImages,
            set: async (config, value) => config.setSetting("COMMAND_IMAGES", value),
        },
        {
            name: "Disable Snipes",
            description: "if snipe/editsnipe should be disabled",
            emoji: [emojis.default.pencil, "default"],
            type: "boolean",
            yesNo: true,
            get: config => config.settings.snipeDisabled,
            set: async (config, value) => config.setSetting("SNIPE_DISABLED", value),
        },
        {
            name: "DM Blame",
            description: "if who performed the action should be said in punishment dms",
            short: "if who performed the action should be said in dms",
            emoji: [emojis.default.tada, "default"],
            type: "boolean",
            yesNo: false,
            get: config => config.settings.dmBlame,
            set: async (config, value) => config.setSetting("DM_BLAME", value),
        },
        {
            name: "Level Up Announcements",
            description: "if level ups should be announced (in channel)",
            emoji: [emojis.default.tada, "default"],
            type: "boolean",
            yesNo: true,
            get: config => config.settings.announceLevelUp,
            set: async (config, value) => config.setSetting("ANNOUNCE_LEVEL_UP", value),
        },
    ],
};
