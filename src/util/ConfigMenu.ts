import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ComponentTypes, type InteractionContent, type MessageActionRow, type User } from "oceanic.js";

import Config from "../config/Config.ts";
import GuildConfig from "../db/Models/GuildConfig.ts";
import UserConfig from "../db/Models/UserConfig.ts";
import { findText, t } from "../i18n/index.ts";

import { inGuild } from "./cmd/Command.ts";
import { Colors, E621ThumbnailTypes, emojis, YiffTypes } from "./Constants.ts";
import { makeEmbed } from "./Embeds.ts";
import { defineComponent } from "./interactions/Handlers.ts";
import { replaceContent } from "./Messages.ts";
import { PermissionsByName } from "./Names.ts";
import { audit } from "./StaffAudit.ts";
import State from "./State.ts";
import { truncate, ucwords } from "./Strings.ts";

import type { CommandInteraction, ComponentInteraction, ValidLocation } from "./cmd/Command.ts";

interface Choice { emoji?: [emoji: string, type: "custom" | "default"]; label: string; value: string }
interface OptionText { description: string; id: string; name: string; short?: string }
export type ConfigOption<C> = OptionText & {
    emoji: [emoji: string, type: "custom" | "default"];
} & (
    | { get: (config: C) => boolean; set: (config: C, value: boolean) => Promise<unknown>; type: "boolean"; yesNo: boolean }
    | { choices: Array<Choice>; get: (config: C) => string; set: (config: C, value: string) => Promise<unknown>; type: "choice" }
);

export interface ConfigMenu<C> {
    command: "preferences" | "settings";
    options: Array<ConfigOption<C>>;
}

const dot = emojis.default.dot;

// the id is also used in the option's text keys, so it stays the same in every language
function describe(command: ConfigMenu<unknown>["command"], id: string): OptionText {
    const key = `commands.${command}.options.${id}`;
    return { id, name: findText(`${key}.name`) ?? id, description: findText(`${key}.description`) ?? id, short: findText(`${key}.short`) };
}

// only what's needed to show a value, so it works with either kind of option
type ValueShape = { choices: Array<Choice>; type: "choice" } | { type: "boolean"; yesNo: boolean };

function formatValue(option: ValueShape, value: boolean | string): string {
    if (option.type === "choice") return `\`${option.choices.find(choice => choice.value === value)?.label ?? String(value)}\``;
    return `\`${option.yesNo ? (value ? t("common.yes") : t("common.no")) : (value ? t("common.enabled") : t("common.disabled"))}\``;
}

/** A server setting's change, for the audit log. Null if the setting is gone */
export function settingText(id: string, value: boolean | string): string | null {
    const option = Settings.options.find(opt => opt.id === id);
    return option === undefined ? null : t("audit.actions.setting", option.name, formatValue(option, value));
}

function validValues(option: ValueShape): string {
    if (option.type === "choice") return option.choices.map(choice => `\`${choice.value}\``).join(", ");
    return option.yesNo ? t("common.config.yesNo") : t("common.config.onOff");
}

export interface Configs { guild: GuildConfig | null; user: UserConfig }
type Entry = { key: string; option: ConfigOption<GuildConfig>; scope: "settings" } | { key: string; option: ConfigOption<UserConfig>; scope: "preferences" };

// keys are a letter and the option's index, which keeps the custom ids short. new options go at the end of their list
function entries(configs: Configs): Array<Entry> {
    return [
        ...Preferences.options.map((option, i): Entry => ({ key: `p${i}`, option, scope: "preferences" })),
        ...(configs.guild === null ? [] : Settings.options.map((option, i): Entry => ({ key: `s${i}`, option, scope: "settings" }))),
    ];
}

const getValue = (entry: Entry, configs: Configs): boolean | string => (entry.scope === "settings" ? entry.option.get(configs.guild!) : entry.option.get(configs.user));

async function setValue(entry: Entry, configs: Configs, value: boolean | string): Promise<void> {
    const config = entry.scope === "settings" ? configs.guild! : configs.user;
    const option = entry.option as ConfigOption<typeof config>;
    if (option.type === "boolean") await option.set(config, Boolean(value));
    else await option.set(config, String(value));
}

/** Server settings need Manage Server to change, preferences don't */
export function canManage(interaction: CommandInteraction | ComponentInteraction): boolean {
    return inGuild(interaction) && (Config.developers.includes(interaction.user.id) || interaction.member.permissions.has("MANAGE_GUILD"));
}

export async function getConfigs(interaction: CommandInteraction | ComponentInteraction): Promise<Configs> {
    const [user, guild] = await Promise.all([UserConfig.get(interaction.user.id), inGuild(interaction) ? GuildConfig.get(interaction.guildID) : null]);
    return { guild, user };
}

const exitButton = (user: string): Parameters<ComponentBuilder["addInteractionButton"]>[0] => ({ customID: State.exit(user), emoji: ComponentBuilder.emojiToPartial(emojis.default.x, "default"), label: t("common.buttons.exit"), style: ButtonColors.RED });

function overview(list: Array<Entry>, configs: Configs): Array<string> {
    const section = (scope: Entry["scope"]): Array<string> => {
        const items = list.filter(entry => entry.scope === scope);
        if (items.length === 0) return [];
        return [`**${t(`commands.${scope}.title`)}**`, ...items.map(entry => `${entry.option.emoji[0]} ${entry.option.name}: ${formatValue(entry.option, getValue(entry, configs))}`), ""];
    };
    return [...section("preferences"), ...section("settings"), t("common.config.overview")];
}

/** The menu, showing everything about the selected option if there is one */
export function configView(user: User, configs: Configs, manage: boolean, selected: string | null = null, note?: string): InteractionContent {
    const list = entries(configs);
    const entry = list.find(e => e.key === selected) ?? null;
    const embed = makeEmbed(true, user);
    const components = new ComponentBuilder<MessageActionRow>()
        .addSelectMenu({
            customID: State.new(user.id, "settings", "view").encode(),
            maxValues: 1,
            minValues: 1,
            options: list.map(e => ({
                label: e.option.name,
                value: e.key,
                description: truncate(t(`common.config.scopes.${e.scope}`, e.option.short ?? e.option.description), 100),
                emoji: ComponentBuilder.emojiToPartial(...e.option.emoji),
                default: e.key === selected,
            })),
            placeholder: t("common.config.pick"),
            type: ComponentTypes.STRING_SELECT,
        });

    if (entry === null) {
        embed.setTitle(t("commands.settings.menuTitle")).setDescription(overview(list, configs));
        components.addInteractionButton(exitButton(user.id));
        return replaceContent({ embeds: embed.toJSON(true), components: components.toJSON() });
    }

    const { option } = entry;
    const current = getValue(entry, configs);
    const locked = entry.scope === "settings" && !manage;
    embed
        .setTitle(t("common.config.title", t(`commands.${entry.scope}.title`), option.name))
        .setDescription([
            ...(note === undefined ? [] : [note, ""]),
            `${dot} ${t("common.config.current", formatValue(option, current))}`,
            `${dot} ${t("common.config.valid", validValues(option))}`,
            `${dot} ${t("common.config.about", option.description)}`,
            ...(locked ? ["", t("common.config.locked")] : []),
        ]);
    // the only note on a locked option is that they can't change it
    if (note !== undefined) embed.setColor(locked ? Colors.red : Colors.green);

    if (option.type === "boolean") {
        const set = (value: number): string => State.new(user.id, "settings", "set").with("option", entry.key).with("value", value).encode();
        components
            .addInteractionButton({ customID: set(1), disabled: locked || current === true, emoji: ComponentBuilder.emojiToPartial(emojis.shared.greenTick, "custom"), label: option.yesNo ? t("common.yes") : t("common.enabled"), style: ButtonColors.GREEN })
            .addInteractionButton({ customID: set(0), disabled: locked || current === false, emoji: ComponentBuilder.emojiToPartial(emojis.shared.redTick, "custom"), label: option.yesNo ? t("common.no") : t("common.disabled"), style: ButtonColors.RED });
    } else {
        components.addSelectMenu({
            customID: State.new(user.id, "settings", "set", 1).with("option", entry.key).encode(),
            disabled: locked,
            maxValues: 1,
            minValues: 1,
            options: option.choices.map(choice => ({ label: choice.label, value: choice.value, emoji: choice.emoji ? ComponentBuilder.emojiToPartial(...choice.emoji) : undefined, default: choice.value === current })),
            placeholder: t("common.config.pickOption"),
            type: ComponentTypes.STRING_SELECT,
        });
    }
    components
        .addInteractionButton({ customID: State.new(user.id, "settings", "home").encode(), emoji: ComponentBuilder.emojiToPartial(emojis.default.back, "default"), label: t("common.buttons.back"), style: ButtonColors.BLURPLE })
        .addInteractionButton(exitButton(user.id));
    return replaceContent({ embeds: embed.toJSON(true), components: components.toJSON() });
}

export function configComponent(action: "home" | "set" | "view"): ReturnType<typeof defineComponent<ValidLocation, Record<string, number | string | null | undefined>>> {
    return defineComponent<ValidLocation, Record<string, number | string | null | undefined>>({
        command: "settings",
        action,
        async handle(interaction, data) {
            const configs = await getConfigs(interaction);
            const manage = canManage(interaction);
            const picked = "values" in interaction.data ? interaction.data.values.getStrings()[0] : undefined;
            if (action === "home") {
                await interaction.editParent(configView(interaction.user, configs, manage));
                return;
            }
            if (action === "view") {
                await interaction.editParent(configView(interaction.user, configs, manage, picked ?? null));
                return;
            }

            const entry = entries(configs).find(e => e.key === data.option);
            if (entry === undefined) throw new Error(`Unknown setting "${String(data.option)}"`);
            const { option } = entry;
            if (entry.scope === "settings" && !manage) {
                await interaction.editParent(configView(interaction.user, configs, manage, entry.key, t("common.needPermission", PermissionsByName.MANAGE_GUILD)));
                return;
            }
            let value: boolean | string | undefined;
            if (option.type === "boolean") value = data.value === 1;
            else {
                // gif thumbnails were dropped, they've been treated as image since
                value = picked === "gif" ? "image" : picked;
                if (!option.choices.some(choice => choice.value === value)) throw new Error(`Invalid value for "${option.name}": ${String(value)}`);
            }
            if (getValue(entry, configs) === value) {
                await interaction.editParent(configView(interaction.user, configs, manage, entry.key));
                return;
            }
            // only server settings are audited
            if (entry.scope === "settings" && inGuild(interaction)) await audit(this, interaction, { type: "setting", setting: option.id, value: value! });
            await setValue(entry, configs, value!);
            await interaction.editParent(configView(interaction.user, configs, manage, entry.key, t("common.config.updated", option.name, formatValue(option, value!))));
        },
    });
}

// options is a getter because custom emojis are only filled in at startup, after this file loads
export const Preferences: ConfigMenu<UserConfig> = {
    command: "preferences",
    // the menu's ids use the order, so new ones go at the end
    get options(): Array<ConfigOption<UserConfig>> {
        return [
            {
                ...describe("preferences", "default-yiff-type"),
                emoji: [emojis.shared.yiff, "custom"],
                type: "choice",
                choices: YiffTypes.map(type => ({ label: ucwords(type), value: type })),
                get: config => config.preferences.defaultYiffType,
                set: async (config, value) => config.setDefaultYiffType(value as typeof YiffTypes[number]),
            },
            {
                ...describe("preferences", "disable-marriage-requests"),
                emoji: [emojis.default.pencil, "default"],
                type: "boolean",
                yesNo: true,
                get: config => config.preferences.disableMarriageRequests,
                set: async (config, value) => config.setPreference("DISABLE_MARRIAGE_REQUESTS", value),
            },
            {
                ...describe("preferences", "disable-snipes"),
                emoji: [emojis.default.pencil, "default"],
                type: "boolean",
                yesNo: true,
                get: config => config.preferences.disableSnipes,
                set: async (config, value) => config.setPreference("DISABLE_SNIPES", value),
            },
            {
                ...describe("preferences", "disable-chat"),
                emoji: [emojis.default.pencil, "default"],
                type: "boolean",
                yesNo: true,
                get: config => config.preferences.disableChat,
                set: async (config, value) => config.setPreference("DISABLE_CHAT", value),
            },
            {
                ...describe("preferences", "disable-vote-dms"),
                emoji: [emojis.default.pencil, "default"],
                type: "boolean",
                yesNo: true,
                get: config => config.preferences.disableVoteDMs,
                set: async (config, value) => config.setPreference("DISABLE_VOTE_DMS", value),
            },
            {
                ...describe("preferences", "vote-reminders"),
                emoji: [emojis.default.pencil, "default"],
                type: "boolean",
                yesNo: true,
                get: config => config.preferences.voteReminders,
                set: async (config, value) => config.setPreference("VOTE_REMINDERS", value),
            },
            {
                ...describe("preferences", "e621-no-flash"),
                emoji: [emojis.shared.gif, "custom"],
                type: "boolean",
                yesNo: false,
                get: config => config.preferences.e621NoFlash,
                set: async (config, value) => config.setPreference("E621_NO_FLASH", value),
            },
            {
                ...describe("preferences", "e621-no-video"),
                emoji: [emojis.shared.gif, "custom"],
                type: "boolean",
                yesNo: false,
                get: config => config.preferences.e621NoVideo,
                set: async (config, value) => config.setPreference("E621_NO_VIDEO", value),
            },
            {
                ...describe("preferences", "e621-thumbnail-type"),
                emoji: [emojis.shared.thumbnail, "custom"],
                type: "choice",
                choices: E621ThumbnailTypes.map(type => ({ label: ucwords(type), value: type, emoji: type === "image" ? [emojis.shared.thumbnail, "custom"] : [emojis.default.x, "default"] })),
                get: config => config.preferences.e621ThumbnailType,
                set: async (config, value) => config.setE621ThumbnailType(value as typeof E621ThumbnailTypes[number]),
            },
            {
                ...describe("preferences", "ephemeral"),
                emoji: [emojis.preferences.ephemeral, "custom"],
                type: "boolean",
                yesNo: false,
                get: config => config.preferences.ephemeral,
                set: async (config, value) => config.setPreference("EPHEMERAL", value),
            },
            {
                ...describe("preferences", "dashboard-nsfw"),
                emoji: [emojis.default.pencil, "default"],
                type: "boolean",
                yesNo: true,
                get: config => config.preferences.dashboardNSFW,
                set: async (config, value) => config.setPreference("DASHBOARD_NSFW", value),
            },
        ];
    },
};

export const Settings: ConfigMenu<GuildConfig> = {
    command: "settings",
    // the menu's ids use the order, so new ones go at the end
    get options(): Array<ConfigOption<GuildConfig>> {
        return [
            {
                ...describe("settings", "auto-link-sourcing"),
                emoji: [emojis.default.tada, "default"],
                type: "boolean",
                yesNo: false,
                get: config => config.settings.autoSourcing,
                set: async (config, value) => config.setSetting("AUTO_SOURCING", value),
            },
            {
                ...describe("settings", "command-images"),
                emoji: [emojis.shared.thumbnail, "custom"],
                type: "boolean",
                yesNo: false,
                get: config => config.settings.commandImages,
                set: async (config, value) => config.setSetting("COMMAND_IMAGES", value),
            },
            {
                ...describe("settings", "disable-snipes"),
                emoji: [emojis.default.pencil, "default"],
                type: "boolean",
                yesNo: true,
                get: config => config.settings.snipeDisabled,
                set: async (config, value) => config.setSetting("SNIPE_DISABLED", value),
            },
            {
                ...describe("settings", "disable-chat"),
                emoji: [emojis.default.pencil, "default"],
                type: "boolean",
                yesNo: true,
                get: config => config.settings.chatDisabled,
                set: async (config, value) => config.setSetting("DISABLE_CHAT", value),
            },
            {
                ...describe("settings", "dm-blame"),
                emoji: [emojis.default.tada, "default"],
                type: "boolean",
                yesNo: false,
                get: config => config.settings.dmBlame,
                set: async (config, value) => config.setSetting("DM_BLAME", value),
            },
            {
                ...describe("settings", "level-up-announcements"),
                emoji: [emojis.default.tada, "default"],
                type: "boolean",
                yesNo: true,
                get: config => config.settings.announceLevelUp,
                set: async (config, value) => config.setSetting("ANNOUNCE_LEVEL_UP", value),
            },
        ];
    },
};
