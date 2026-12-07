import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type InteractionContent, type MessageActionRow, TextableGuildChannelsWithoutThreadsTypes, type Webhook } from "oceanic.js";

import AutoPostingEntry, {
    type AddCheck,
    AutoPostingCategories,
    AutoPostingCategoryChoices,
    AutoPostingNSFW,
    AutoPostingStatus,
    AutoPostingStatusNames,
    type AutoPostingTime,
    AutoPostingTypes,
    ValidAutoPostingTimes,
} from "../../../db/Models/AutoPostingEntry.ts";
import Command, { type CommandInteraction, type ComponentInteraction, ValidLocation } from "../../../util/cmd/Command.ts";
import { Colors, Links } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { isLockable } from "../../../util/Locks.ts";
import State from "../../../util/State.ts";
import { expandUUID, readableConstant, shrinkUUID } from "../../../util/Strings.ts";
import { type AfterWebhook, webhookPicker } from "../../../util/WebhookSetup.ts";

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
        case "MAX_ENABLED": return `H-hey! This server already has the maximum amount of enabled autoposting entries (${AutoPostingEntry.MAX_ENABLED}).. Remove or disable some to add more.`;
        case "MAX_PER_TYPE": return `H-hey! This server already has the maximum amount of autoposting for **${typeName(type)}** enabled.. Remove some to add more.`;
        case "CHANNEL_ALREADY_ENABLED": return `H-hey! This server already has autoposting for **${typeName(type)}** enabled in <#${channel}>..`;
    }
}

export async function enableError(client: MaidBoye, entry: AutoPostingEntry): Promise<string | null> {
    const check = await entry.canEnable(client);
    switch (check) {
        case true: return null;
        case "ALREADY_ENABLED": return "H-hey! That entry is already enabled..";
        case "WEBHOOK_DELETED": return "That entry was disabled due to the webhook being deleted. It cannot be enabled, please remove it and re-add it.";
        case "NSFW_CHECK_FAILED": return `H-hey! Autoposting of **${entry.typeName}** must be done in an nsfw channel. Please make <#${entry.channelID}> nsfw and try again.`;
        default: return addCheckMessage(check, entry.type, entry.channelID);
    }
}

export const describeEntry = (entry: AutoPostingEntry): string => `**${entry.typeName}** every **${entry.time} Minutes** in <#${entry.channelID}>`;

export const enableAutoposting: AfterWebhook = async function (interaction, channel, webhook: Webhook, extra) {
    const type = parseType(AutoPostingTypes[Number(extra.type)] ?? "");
    const time = Number(extra.time);
    if (type === undefined || !ValidAutoPostingTimes.includes(time)) return { content: "H-hey! That isn't a valid autoposting type..", components: [] };
    const check = await AutoPostingEntry.canAdd(type, interaction.guildID, channel);
    if (check !== true) return { content: addCheckMessage(check, type, channel), components: [] };
    await AutoPostingEntry.create({ type, time: time as AutoPostingTime, channel_id: channel, webhook_id: webhook.id, webhook_token: webhook.token!, guild_id: interaction.guildID });
    const embed = makeEmbed(true).setTitle("AutoPosting Enabled").setDescription(`Autoposting of **${typeName(type)}** has been enabled every **${time} Minutes** in this channel by ${interaction.user.mention}.`);
    if (webhook.avatar) embed.setThumbnail(webhook.avatarURL()!);
    await this.rest.webhooks.execute(webhook.id, webhook.token!, { embeds: embed.toJSON(true) }).catch(() => null);
    return { content: `Autoposting of **${typeName(type)}** has been enabled every **${time} Minutes** in <#${channel}> via **${webhook.name ?? webhook.id}**.`, components: [] };
};

export async function getPage(interaction: CommandInteraction<ValidLocation.GUILD> | ComponentInteraction<ValidLocation.GUILD>, channel: string | null, page: number): Promise<InteractionContent> {
    const entries = (await AutoPostingEntry.getAll(interaction.guildID)).filter(entry => channel === null || entry.channelID === channel);
    const pages = Math.max(1, Math.ceil(entries.length / PER_PAGE));
    page = Math.min(Math.max(page, 1), pages);
    const nav = (dir: -1 | 1): string => State.new(interaction.user.id, "autoposting", "nav").with("channel", channel).with("page", page).with("dir", dir).encode();
    return {
        embeds: makeEmbed(true, interaction.user)
            .setDescription(entries.slice((page - 1) * PER_PAGE, page * PER_PAGE).map(entry => `${describeEntry(entry)} (Status: **${AutoPostingStatusNames[entry.status]}**)`).join("\n") || "There aren't any entries to list.")
            .setColor(Colors.gold)
            .setFooter(`Page ${page}/${pages}`)
            .toJSON(true),
        components: new ComponentBuilder<MessageActionRow>()
            .addInteractionButton({ customID: nav(-1), disabled: page <= 1, label: "Previous Page", style: ButtonColors.BLURPLE })
            .addInteractionButton({ customID: State.exit(interaction.user.id), label: "Exit", style: ButtonColors.RED })
            .addInteractionButton({ customID: nav(1), disabled: page >= pages, label: "Next Page", style: ButtonColors.BLURPLE })
            .toJSON(),
    };
}

function confirm(user: string, action: string, entry: string, content: string): InteractionContent {
    return {
        content,
        components: new ComponentBuilder<MessageActionRow>()
            .addInteractionButton({ customID: State.new(user, "autoposting", action).with("entry", entry).encode(), label: "Yes", style: ButtonColors.GREEN })
            .addInteractionButton({ customID: State.cancel(user), label: "No", style: ButtonColors.RED })
            .toJSON(),
    };
}

const channelOption = (description: string): InstanceType<typeof Command.Option> => new Command.Option(ApplicationCommandOptionTypes.CHANNEL, "channel").setDescription(description).setChannelTypes(TextableGuildChannelsWithoutThreadsTypes);
const entryOption = (description: string): InstanceType<typeof Command.Option> => new Command.Option(ApplicationCommandOptionTypes.STRING, "entry").setDescription(description).setRequired().setAutocomplete();

export default new Command(import.meta.url, "autoposting")
    .setDescription("Manage the autoposting for this server")
    .setPermissions("user", "MANAGE_GUILD")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "add").setDescription("Add an autoposting entry.")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "category").setDescription("The category of autoposting types to pick from.").setRequired().setChoices(AutoPostingCategoryChoices))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "type").setDescription("The type to enable.").setRequired().setAutocomplete())
        .addOption(new Command.Option(ApplicationCommandOptionTypes.NUMBER, "time").setDescription("How often to autopost.").setRequired().setChoices(ValidAutoPostingTimes.map(time => ({ name: `${time} Minutes`, value: time }))))
        .addOption(channelOption("The channel to post to. Defaults to the current channel.")))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "clear").setDescription("Clear all autoposting entries.")
        .addOption(channelOption("The channel to clear. Defaults to global.")))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "list").setDescription("List all autoposting entries.")
        .addOption(channelOption("The channel to list. Defaults to global.")))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "remove").setDescription("Remove an autoposting entry.")
        .addOption(entryOption("The entry to remove.")))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "enable").setDescription("Enable a disabled autoposting entry.")
        .addOption(entryOption("The entry to enable.")))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "disable").setDescription("Disable an autoposting entry.")
        .addOption(entryOption("The entry to disable.")))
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
            await interaction.reply({ content: `H-hey! <#${channelOption.id}> is not a valid textable channel..` });
            return;
        }
        switch (sub) {
            case "add": {
                const channel = channelOption ?? interaction.channel;
                const type = parseType(rawType);
                if (type === undefined || (category !== null && !AutoPostingCategories[category].includes(type))) {
                    await interaction.reply({ content: "H-hey! That isn't a valid autoposting type.." });
                    return;
                }
                if (!ValidAutoPostingTimes.includes(time)) {
                    await interaction.reply({ content: `H-hey! **${time}** is not a valid autoposting time..` });
                    return;
                }
                const entries = await AutoPostingEntry.getAll(interaction.guildID);
                if (entries.length >= AutoPostingEntry.MAX_TOTAL) {
                    await interaction.reply({ content: `H-hey! This server already has the maximum amount of autoposting entries (${AutoPostingEntry.MAX_TOTAL}).. Remove some to add more.\n\nNote: This includes both enabled and disabled entries.` });
                    return;
                }
                const disabled = entries.find(entry => entry.type === type && entry.channelID === channel.id && entry.status !== AutoPostingStatus.ENABLED);
                if (disabled) {
                    await interaction.reply({ content: `H-hey! There's already a disabled entry for **${typeName(type)}** in <#${channel.id}>.. Enable or remove it instead.` });
                    return;
                }
                const check = await AutoPostingEntry.canAdd(type, interaction.guildID, channel.id);
                if (check !== true) {
                    await interaction.reply({ content: addCheckMessage(check, type, channel.id) });
                    return;
                }
                const full = interaction.guild.channels.get(channel.id);
                if (AutoPostingNSFW.includes(type) && !(full !== undefined && isLockable(full) && full.nsfw)) {
                    await interaction.reply({ content: `H-hey! Autoposting of **${typeName(type)}** must be done in an nsfw channel.` });
                    return;
                }
                const permissions = channelOption && "appPermissions" in channelOption ? channelOption.appPermissions : interaction.appPermissions;
                const picker = await webhookPicker(this, interaction.user.id, "autoposting", channel.id, permissions.has("MANAGE_WEBHOOKS"), {
                    extra: { type, time },
                    prompt: `Please select an option for enabling the autoposting of **${typeName(type)}** in <#${channel.id}>.`,
                });
                await interaction.reply(picker ?? { content: "H-hey! This channel has the maximum amount of webhooks (**15**), and none of them are usable by us. Keep in mind we can't use webhooks created by other bots. Delete some of them and try again." });
                return;
            }
            case "clear": {
                const count = (await AutoPostingEntry.getAll(interaction.guildID)).filter(entry => channelOption === null || entry.channelID === channelOption.id).length;
                if (count === 0) {
                    await interaction.reply({ content: "H-hey! There aren't any entries to clear.." });
                    return;
                }
                await interaction.reply({
                    content: `Are you sure you want to clear **${count}** autoposting entries${channelOption ? ` in <#${channelOption.id}>` : ""}?`,
                    components: new ComponentBuilder<MessageActionRow>()
                        .addInteractionButton({ customID: State.new(interaction.user.id, "autoposting", "clear").with("channel", channelOption?.id ?? null).encode(), label: "Yes", style: ButtonColors.GREEN })
                        .addInteractionButton({ customID: State.cancel(interaction.user.id), label: "No", style: ButtonColors.RED })
                        .toJSON(),
                });
                return;
            }
            case "list": {
                if (await AutoPostingEntry.getCount(interaction.guildID, undefined, channelOption?.id, true) === 0) {
                    await interaction.reply({ content: "H-hey! There aren't any entries to list.." });
                    return;
                }
                await interaction.reply(await getPage(interaction, channelOption?.id ?? null, 1));
                return;
            }
            case "remove": {
                const entry = await getEntry(interaction.guildID, entryID);
                if (entry === null) {
                    await interaction.reply({ content: "H-hey! That entry doesn't exist.." });
                    return;
                }
                await interaction.reply(confirm(interaction.user.id, "remove", shrinkUUID(entry.id), `Are you sure you want to remove the autoposting of ${describeEntry(entry)}?`));
                return;
            }
            case "enable":
            case "disable": {
                const enable = sub === "enable";
                let entry: AutoPostingEntry | null;
                if (entryID === "all") {
                    const entries = await AutoPostingEntry.getAll(interaction.guildID, enable ? "disabled" : "enabled");
                    if (entries.length === 0) {
                        await interaction.reply({ content: `H-hey! There aren't any entries to ${sub}..` });
                        return;
                    }
                    if (entries.length !== 1) {
                        await interaction.reply(confirm(interaction.user.id, sub, "all", `Are you sure you want to ${sub} **${entries.length}** autoposting entries?`));
                        return;
                    }
                    entry = entries[0]!;
                } else {
                    entry = await getEntry(interaction.guildID, entryID);
                }
                if (entry === null) {
                    await interaction.reply({ content: "H-hey! That entry doesn't exist.." });
                    return;
                }
                if (!enable) {
                    if (entry.status !== AutoPostingStatus.ENABLED) {
                        await interaction.reply({ content: "H-hey! That entry is already disabled.." });
                        return;
                    }
                    await interaction.reply(confirm(interaction.user.id, "disable", shrinkUUID(entry.id), `Are you sure you want to disable the autoposting of ${describeEntry(entry)}?`));
                    return;
                }
                const error = await enableError(this, entry);
                if (error !== null) {
                    await interaction.reply(entry.status === AutoPostingStatus.WEBHOOK_DELETED
                        ? {
                                content: error,
                                components: new ComponentBuilder<MessageActionRow>()
                                    .addInteractionButton({ customID: State.new(interaction.user.id, "autoposting", "remove").with("entry", shrinkUUID(entry.id)).encode(), label: "Delete Entry", style: ButtonColors.RED })
                                    .toJSON(),
                            }
                        : { content: error });
                    return;
                }
                const notes = entry.status === AutoPostingStatus.REPEATED_FAILURES
                    ? `This entry was disabled due to repeated failures when attempting to post. If this is a recurring issue, please join our support server. (${Links.discord})`
                    : "This entry was manually disabled.";
                await interaction.reply(confirm(interaction.user.id, "enable", shrinkUUID(entry.id), `Are you sure you want to enable the autoposting of ${describeEntry(entry)}?\n\n${notes}`));
                return;
            }
        }
    });
