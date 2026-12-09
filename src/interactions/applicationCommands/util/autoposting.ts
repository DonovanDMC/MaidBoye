import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type InteractionContent, type MessageActionRow, TextableGuildChannelsWithoutThreadsTypes, type Webhook } from "oceanic.js";

import AutoPostingEntry, {
    type AddCheck,
    AutoPostingCategories,
    AutoPostingCategoryChoices,
    AutoPostingNSFW,
    AutoPostingStatus,
    autoPostingStatusName,
    type AutoPostingTime,
    AutoPostingTypes,
    ValidAutoPostingTimes,
} from "../../../db/Models/AutoPostingEntry.ts";
import { t } from "../../../i18n/index.ts";
import Command, { type CommandInteraction, type ComponentInteraction, ValidLocation } from "../../../util/cmd/Command.ts";
import { Colors, Links } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { isLockable } from "../../../util/Locks.ts";
import State from "../../../util/State.ts";
import { expandUUID, readableConstant, shrinkUUID } from "../../../util/Strings.ts";
import { webhookPicker, type WebhookExtra } from "../../../util/WebhookSetup.ts";

import type MaidBoye from "../../../Client.ts";

const PER_PAGE = 10;
export const typeName = (type: number): string => readableConstant(AutoPostingTypes[type] ?? String(type));

// discord sometimes sends the choice's name instead of its value
function parseType(raw: string): AutoPostingTypes | undefined {
    const name = (Object.hasOwn(AutoPostingTypes, raw) ? raw : raw.toUpperCase().replaceAll(/\s/g, "_")) as keyof typeof AutoPostingTypes;
    const type = AutoPostingTypes[name] as AutoPostingTypes | undefined;
    return typeof type === "number" ? type : undefined;
}

export async function getEntry(guild: string, id: string): Promise<AutoPostingEntry | null> {
    const uuid = expandUUID(id);
    return uuid === null ? null : AutoPostingEntry.getForGuild(guild, uuid);
}

export function addCheckMessage(check: AddCheck, type: number, channel: string): string {
    switch (check) {
        case "MAX_ENABLED": return t("commands.autoposting.maxEnabled", AutoPostingEntry.MAX_ENABLED);
        case "MAX_PER_TYPE": return t("commands.autoposting.maxPerType", typeName(type));
        case "CHANNEL_ALREADY_ENABLED": return t("commands.autoposting.channelEnabled", typeName(type), channel);
    }
}

export async function enableError(client: MaidBoye, entry: AutoPostingEntry): Promise<string | null> {
    const check = await entry.canEnable(client);
    switch (check) {
        case true: return null;
        case "ALREADY_ENABLED": return t("commands.autoposting.alreadyEnabled");
        case "WEBHOOK_DELETED": return t("commands.autoposting.webhookDeleted");
        case "NSFW_CHECK_FAILED": return t("commands.autoposting.needsNSFW", entry.typeName, entry.channelID);
        case "NO_CHANNEL_ACCESS": return t("commands.autoposting.needsAccess", entry.typeName, entry.channelID);
        case "INCONSISTENT_STATE": return t("commands.autoposting.inconsistent");
        case "CHECK_FAILED": return t("commands.autoposting.checkFailed");
        default: return addCheckMessage(check, entry.type, entry.channelID);
    }
}

export const describeEntry = (entry: AutoPostingEntry): string => t("commands.autoposting.entry", entry.typeName, entry.time, entry.channelID);

// the dashboard calls this too, so it only takes what it uses from the interaction
export async function enableAutoposting(this: MaidBoye, interaction: { guildID: string; user: { mention: string } }, channel: string, webhook: Webhook, extra: WebhookExtra): Promise<InteractionContent> {
    const type = parseType(AutoPostingTypes[Number(extra.type)] ?? "");
    const time = Number(extra.time);
    if (type === undefined || !ValidAutoPostingTimes.includes(time)) return { content: t("commands.autoposting.badType"), components: [] };
    const check = await AutoPostingEntry.canAdd(type, interaction.guildID, channel);
    if (check !== true) return { content: addCheckMessage(check, type, channel), components: [] };
    await AutoPostingEntry.create({ type, time: time as AutoPostingTime, channel_id: channel, webhook_id: webhook.id, webhook_token: webhook.token!, guild_id: interaction.guildID });
    const embed = makeEmbed(true).setTitle(t("commands.autoposting.enabledTitle")).setDescription(t("commands.autoposting.enabledBody", typeName(type), time, interaction.user.mention));
    if (webhook.avatar) embed.setThumbnail(webhook.avatarURL()!);
    await this.rest.webhooks.execute(webhook.id, webhook.token!, { embeds: embed.toJSON(true) }).catch(() => null);
    return { content: t("commands.autoposting.enabled", typeName(type), time, channel, webhook.name ?? webhook.id), components: [] };
}

export async function getPage(interaction: CommandInteraction<ValidLocation.GUILD> | ComponentInteraction<ValidLocation.GUILD>, channel: string | null, page: number): Promise<InteractionContent> {
    const entries = (await AutoPostingEntry.getAll(interaction.guildID)).filter(entry => channel === null || entry.channelID === channel);
    const pages = Math.max(1, Math.ceil(entries.length / PER_PAGE));
    page = Math.min(Math.max(page, 1), pages);
    const nav = (dir: -1 | 1): string => State.new(interaction.user.id, "autoposting", "nav").with("channel", channel).with("page", page).with("dir", dir).encode();
    return {
        embeds: makeEmbed(true, interaction.user)
            .setDescription(entries.slice((page - 1) * PER_PAGE, page * PER_PAGE).map(entry => t("commands.autoposting.status", describeEntry(entry), autoPostingStatusName(entry.status))).join("\n") || t("commands.autoposting.empty"))
            .setColor(Colors.gold)
            .setFooter(t("common.page", page, pages))
            .toJSON(true),
        components: new ComponentBuilder<MessageActionRow>()
            .addInteractionButton({ customID: nav(-1), disabled: page <= 1, label: t("common.buttons.previous"), style: ButtonColors.BLURPLE })
            .addInteractionButton({ customID: State.exit(interaction.user.id), label: t("common.buttons.exit"), style: ButtonColors.RED })
            .addInteractionButton({ customID: nav(1), disabled: page >= pages, label: t("common.buttons.next"), style: ButtonColors.BLURPLE })
            .toJSON(),
    };
}

function confirm(user: string, action: string, entry: string, content: string): InteractionContent {
    return {
        content,
        components: new ComponentBuilder<MessageActionRow>()
            .addInteractionButton({ customID: State.new(user, "autoposting", action).with("entry", entry).encode(), label: t("common.buttons.yes"), style: ButtonColors.GREEN })
            .addInteractionButton({ customID: State.cancel(user), label: t("common.buttons.no"), style: ButtonColors.RED })
            .toJSON(),
    };
}

const channelOption = (): InstanceType<typeof Command.Option> => new Command.Option(ApplicationCommandOptionTypes.CHANNEL, "channel").setChannelTypes(TextableGuildChannelsWithoutThreadsTypes);
const entryOption = (): InstanceType<typeof Command.Option> => new Command.Option(ApplicationCommandOptionTypes.STRING, "entry").setRequired().setAutocomplete();

export default new Command(import.meta.url, "autoposting")
    .setPermissions("user", "MANAGE_GUILD")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "add")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "category").setRequired().setChoices(AutoPostingCategoryChoices))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "type").setRequired().setAutocomplete())
        .addOption(new Command.Option(ApplicationCommandOptionTypes.NUMBER, "time").setRequired().setChoices(ValidAutoPostingTimes.map(time => ({ name: t("commands.autoposting.minutes", time), value: time }))))
        .addOption(channelOption()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "clear")
        .addOption(channelOption()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "list")
        .addOption(channelOption()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "remove")
        .addOption(entryOption()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "enable")
        .addOption(entryOption()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "disable")
        .addOption(entryOption()))
    .setOptionsParser(interaction => ({
        sub: interaction.data.options.getSubCommand<["add" | "clear" | "disable" | "enable" | "list" | "remove"]>(true)[0],
        category: interaction.data.options.getString<keyof typeof AutoPostingCategories>("category") ?? null,
        type: interaction.data.options.getString("type") ?? "",
        time: interaction.data.options.getNumber("time") ?? 60,
        channel: interaction.data.options.getChannel("channel") ?? null,
        entry: interaction.data.options.getString("entry") ?? "",
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setExecutor(async function (interaction, { sub, category, type: rawType, time, channel: channelOption, entry: entryID }) {
        // checked on a copy, so channelOption keeps its type
        if (channelOption && !isLockable({ type: channelOption.type })) {
            await interaction.reply({ content: t("webhooks.badChannel", channelOption.id) });
            return;
        }
        switch (sub) {
            case "add": {
                const channel = channelOption ?? interaction.channel;
                const type = parseType(rawType);
                if (type === undefined || (category !== null && !AutoPostingCategories[category].includes(type))) {
                    await interaction.reply({ content: t("commands.autoposting.badType") });
                    return;
                }
                if (!ValidAutoPostingTimes.includes(time)) {
                    await interaction.reply({ content: t("commands.autoposting.badTime", time) });
                    return;
                }
                const entries = await AutoPostingEntry.getAll(interaction.guildID);
                if (entries.length >= AutoPostingEntry.MAX_TOTAL) {
                    await interaction.reply({ content: t("commands.autoposting.tooMany", AutoPostingEntry.MAX_TOTAL) });
                    return;
                }
                const disabled = entries.find(entry => entry.type === type && entry.channelID === channel.id && entry.status !== AutoPostingStatus.ENABLED);
                if (disabled) {
                    await interaction.reply({ content: t("commands.autoposting.disabledExists", typeName(type), channel.id) });
                    return;
                }
                const check = await AutoPostingEntry.canAdd(type, interaction.guildID, channel.id);
                if (check !== true) {
                    await interaction.reply({ content: addCheckMessage(check, type, channel.id) });
                    return;
                }
                const full = interaction.guild.channels.get(channel.id);
                if (AutoPostingNSFW.includes(type) && !(full !== undefined && isLockable(full) && full.nsfw)) {
                    await interaction.reply({ content: t("commands.autoposting.nsfw", typeName(type)) });
                    return;
                }
                const permissions = channelOption && "appPermissions" in channelOption ? channelOption.appPermissions : interaction.appPermissions;
                const picker = await webhookPicker(this, interaction.user.id, "autoposting", channel.id, permissions.has("MANAGE_WEBHOOKS"), {
                    extra: { type, time },
                    prompt: t("commands.autoposting.prompt", typeName(type), channel.id),
                });
                await interaction.reply(picker ?? { content: t("webhooks.noRoom") });
                return;
            }
            case "clear": {
                const count = (await AutoPostingEntry.getAll(interaction.guildID)).filter(entry => channelOption === null || entry.channelID === channelOption.id).length;
                if (count === 0) {
                    await interaction.reply({ content: t("commands.autoposting.noneTo", "clear") });
                    return;
                }
                await interaction.reply({
                    content: t("commands.autoposting.confirmClear", count, channelOption ? channelOption.id : null),
                    components: new ComponentBuilder<MessageActionRow>()
                        .addInteractionButton({ customID: State.new(interaction.user.id, "autoposting", "clear").with("channel", channelOption?.id ?? null).encode(), label: t("common.buttons.yes"), style: ButtonColors.GREEN })
                        .addInteractionButton({ customID: State.cancel(interaction.user.id), label: t("common.buttons.no"), style: ButtonColors.RED })
                        .toJSON(),
                });
                return;
            }
            case "list": {
                if (await AutoPostingEntry.getCount(interaction.guildID, undefined, channelOption?.id, true) === 0) {
                    await interaction.reply({ content: t("commands.autoposting.empty") });
                    return;
                }
                await interaction.reply(await getPage(interaction, channelOption?.id ?? null, 1));
                return;
            }
            case "remove": {
                const entry = await getEntry(interaction.guildID, entryID);
                if (entry === null) {
                    await interaction.reply({ content: t("commands.autoposting.notFound") });
                    return;
                }
                await interaction.reply(confirm(interaction.user.id, "remove", shrinkUUID(entry.id), t("commands.autoposting.confirmRemove", describeEntry(entry))));
                return;
            }
            case "enable":
            case "disable": {
                const enable = sub === "enable";
                let entry: AutoPostingEntry | null;
                if (entryID === "all") {
                    const entries = await AutoPostingEntry.getAll(interaction.guildID, enable ? "disabled" : "enabled");
                    if (entries.length === 0) {
                        await interaction.reply({ content: t("commands.autoposting.noneTo", sub) });
                        return;
                    }
                    if (entries.length !== 1) {
                        await interaction.reply(confirm(interaction.user.id, sub, "all", t("commands.autoposting.confirmAll", sub, entries.length)));
                        return;
                    }
                    entry = entries[0]!;
                } else {
                    entry = await getEntry(interaction.guildID, entryID);
                }
                if (entry === null) {
                    await interaction.reply({ content: t("commands.autoposting.notFound") });
                    return;
                }
                if (!enable) {
                    if (entry.status !== AutoPostingStatus.ENABLED) {
                        await interaction.reply({ content: t("commands.autoposting.alreadyDisabled") });
                        return;
                    }
                    await interaction.reply(confirm(interaction.user.id, "disable", shrinkUUID(entry.id), t("commands.autoposting.confirmDisable", describeEntry(entry))));
                    return;
                }
                const error = await enableError(this, entry);
                if (error !== null) {
                    await interaction.reply(entry.status === AutoPostingStatus.WEBHOOK_DELETED
                        ? {
                                content: error,
                                components: new ComponentBuilder<MessageActionRow>()
                                    .addInteractionButton({ customID: State.new(interaction.user.id, "autoposting", "remove").with("entry", shrinkUUID(entry.id)).encode(), label: t("commands.autoposting.deleteEntry"), style: ButtonColors.RED })
                                    .toJSON(),
                            }
                        : { content: error });
                    return;
                }
                const notes = entry.status === AutoPostingStatus.REPEATED_FAILURES
                    ? t("commands.autoposting.autoDisabled", Links.discord)
                    : (entry.status === AutoPostingStatus.DISABLED ? t("commands.autoposting.manuallyDisabled") : t("commands.autoposting.nsfwCheckDisabled"));
                await interaction.reply(confirm(interaction.user.id, "enable", shrinkUUID(entry.id), t("commands.autoposting.confirmEnable", describeEntry(entry), notes)));
                return;
            }
        }
    });
