import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type InteractionContent, type MessageActionRow, TextableGuildChannelsWithoutThreadsTypes, type Webhook } from "oceanic.js";

import LogEvent, { LogCategories, LogCategoriesChoices, LogEvents, LogEventsAllValue } from "../../../db/Models/LogEvent.ts";
import Command, { type CommandInteraction, type ComponentInteraction, ValidLocation } from "../../../util/cmd/Command.ts";
import { Colors } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { seedInvites } from "../../../util/InviteTracker.ts";
import { isLockable } from "../../../util/Locks.ts";
import State from "../../../util/State.ts";
import { readableConstant } from "../../../util/Strings.ts";
import { webhookPicker, type WebhookExtra } from "../../../util/WebhookSetup.ts";

import type MaidBoye from "../../../Client.ts";

const PER_PAGE = 10;
export const eventName = (event: number): string => readableConstant(LogEvents[event] ?? String(event));

// discord sometimes sends the choice's name instead of its value
function parseEvent(raw: string): LogEvents | undefined {
    const name = (Object.hasOwn(LogEvents, raw) ? raw : raw.toUpperCase().replaceAll(/\s/g, "_")) as keyof typeof LogEvents;
    const event = LogEvents[name] as LogEvents | undefined;
    return typeof event === "number" ? event : undefined;
}

export async function enableLogging(this: MaidBoye, interaction: ComponentInteraction<ValidLocation.GUILD> | { guild: CommandInteraction<ValidLocation.GUILD>["guild"]; guildID: string; user: { mention: string } }, channel: string, webhook: Webhook, extra: WebhookExtra): Promise<InteractionContent> {
    const event = parseEvent(LogEvents[Number(extra.event)] ?? "");
    if (event === undefined) return { content: "H-hey! That isn't a valid event..", components: [] };
    if (event === LogEvents.INVITE_TRACKING) {
        if (!interaction.guild.clientMember.permissions.has("MANAGE_GUILD")) return { content: "H-hey! I need the **Manage Server** permission to enable invite tracking..", components: [] };
        await seedInvites(interaction.guild);
    }
    const entry = await LogEvent.create({ event, channel_id: channel, webhook_id: webhook.id, webhook_token: webhook.token!, guild_id: interaction.guildID });
    if (event === LogEvents.ALL) {
        for (const other of await LogEvent.getAll(interaction.guildID)) {
            if (other.channelID === channel && other.id !== entry.id) await other.delete();
        }
    }
    const embed = makeEmbed(true).setTitle("Logging Enabled").setDescription(`Logging of **${eventName(event)}** has been enabled in this channel by ${interaction.user.mention}.`);
    if (webhook.avatar) embed.setThumbnail(webhook.avatarURL()!);
    await this.rest.webhooks.execute(webhook.id, webhook.token!, { embeds: embed.toJSON(true) }).catch(() => null);
    return { content: `Logging of **${eventName(event)}** has been enabled in <#${channel}> via **${webhook.name ?? webhook.id}**.`, components: [] };
}

export async function getPage(interaction: CommandInteraction<ValidLocation.GUILD> | ComponentInteraction<ValidLocation.GUILD>, channel: string | null, page: number): Promise<InteractionContent> {
    const entries = (await LogEvent.getAll(interaction.guildID)).filter(entry => channel === null || entry.channelID === channel);
    const pages = Math.max(1, Math.ceil(entries.length / PER_PAGE));
    page = Math.min(Math.max(page, 1), pages);
    const nav = (dir: -1 | 1): string => State.new(interaction.user.id, "logging", "nav").with("channel", channel).with("page", page).with("dir", dir).encode();
    return {
        embeds: makeEmbed(true, interaction.user)
            .setDescription(entries.slice((page - 1) * PER_PAGE, page * PER_PAGE).map(entry => `**${eventName(entry.event)}** in <#${entry.channelID}>`).join("\n") || "There aren't any entries to list.")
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

const channelOption = (description: string): InstanceType<typeof Command.Option> => new Command.Option(ApplicationCommandOptionTypes.CHANNEL, "channel").setDescription(description).setChannelTypes(TextableGuildChannelsWithoutThreadsTypes);

export default new Command(import.meta.url, "logging")
    .setDescription("Manage the logging for this server")
    .setPermissions("user", "MANAGE_GUILD")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "add").setDescription("Add a logging entry.")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "category").setDescription("The category of events to pick from.").setRequired().setChoices(LogCategoriesChoices))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "event").setDescription("The event to log.").setRequired().setAutocomplete())
        .addOption(channelOption("The channel to log to. Defaults to the current channel.")))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "clear").setDescription("Clear all logging entries.")
        .addOption(channelOption("The channel to clear. Defaults to global.")))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "list").setDescription("List all logging entries.")
        .addOption(channelOption("The channel to list. Defaults to global.")))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "remove").setDescription("Remove a logging entry.")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "entry").setDescription("The entry to remove.").setRequired().setAutocomplete()))
    .setOptionsParser(interaction => ({
        sub: interaction.data.options.getSubCommand<["add" | "clear" | "list" | "remove"]>(true)[0],
        category: interaction.data.options.getString<keyof typeof LogCategories>("category") ?? null,
        event: interaction.data.options.getString("event") ?? "",
        channel: interaction.data.options.getChannel("channel") ?? null,
        entry: interaction.data.options.getString("entry") ?? "",
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setExecutor(async function (interaction, { sub, category, event: rawEvent, channel: channelOption, entry: entryID }) {
        // checked on a copy, so channelOption keeps its type
        if (channelOption && !isLockable({ type: channelOption.type })) {
            await interaction.reply({ content: `H-hey! <#${channelOption.id}> is not a valid textable channel..` });
            return;
        }
        switch (sub) {
            case "add": {
                const channel = channelOption ?? interaction.channel;
                const event = parseEvent(rawEvent);
                if (event === undefined || (category !== null && !LogCategories[category].includes(event))) {
                    await interaction.reply({ content: "H-hey! That isn't a valid event.." });
                    return;
                }
                const total = await LogEvent.getCount(interaction.guildID);
                const entries = await LogEvent.getAll(interaction.guildID);
                const same = entries.filter(entry => entry.event === event);
                if (total >= LogEvent.MAX_EVENTS) {
                    await interaction.reply({ content: `H-hey! This server already has the maximum amount of logging (${LogEvent.MAX_EVENTS}) enabled.. Remove some to add more.\n\n(Note: **All** counts as \`${LogEventsAllValue}\` entries)` });
                    return;
                }
                if (event === LogEvents.ALL && same.length !== 0) {
                    await interaction.reply({ content: "H-hey! You can only have 1 **All** at a time.." });
                    return;
                }
                if (same.length >= LogEvent.MAX_EVENTS_PER_TYPE) {
                    await interaction.reply({ content: `H-hey! This server already has the maximum amount of logging for **${eventName(event)}** enabled.. Remove some to add more.` });
                    return;
                }
                if (same.some(entry => entry.channelID === channel.id)) {
                    await interaction.reply({ content: `H-hey! This server already has logging for **${eventName(event)}** enabled in <#${channel.id}>..` });
                    return;
                }
                const permissions = channelOption && "appPermissions" in channelOption ? channelOption.appPermissions : interaction.appPermissions;
                if (event === LogEvents.INVITE_TRACKING && !interaction.guild.clientMember.permissions.has("MANAGE_GUILD")) {
                    await interaction.reply({ content: "H-hey! I need the **Manage Server** permission to enable invite tracking.." });
                    return;
                }
                if (total + (event === LogEvents.ALL ? LogEventsAllValue : 1) > LogEvent.MAX_EVENTS) {
                    await interaction.reply({ content: `H-hey! Adding that would put you over the logging limit (${LogEvent.MAX_EVENTS}).. Remove some to add it.\n\n(Note: **All** counts as \`${LogEventsAllValue}\` entries)` });
                    return;
                }
                const picker = await webhookPicker(this, interaction.user.id, "logging", channel.id, permissions.has("MANAGE_WEBHOOKS"), {
                    extra: { event },
                    prompt: `Please select an option for enabling the logging of **${eventName(event)}** in <#${channel.id}>.`,
                });
                await interaction.reply(picker ?? { content: "H-hey! This channel has the maximum amount of webhooks (**15**), and none of them are usable by us. Keep in mind we can't use webhooks created by other bots. Delete some of them and try again." });
                return;
            }
            case "clear": {
                const count = (await LogEvent.getAll(interaction.guildID)).filter(entry => channelOption === null || entry.channelID === channelOption.id).length;
                if (count === 0) {
                    await interaction.reply({ content: "H-hey! There aren't any entries to clear.." });
                    return;
                }
                await interaction.reply({
                    content: `Are you sure you want to clear **${count}** logging entries${channelOption ? ` in <#${channelOption.id}>` : ""}?`,
                    components: new ComponentBuilder<MessageActionRow>()
                        .addInteractionButton({ customID: State.new(interaction.user.id, "logging", "clear").with("channel", channelOption?.id ?? null).encode(), label: "Yes", style: ButtonColors.GREEN })
                        .addInteractionButton({ customID: State.cancel(interaction.user.id), label: "No", style: ButtonColors.RED })
                        .toJSON(),
                });
                return;
            }
            case "list": {
                if (!(await LogEvent.getAll(interaction.guildID)).some(entry => channelOption === null || entry.channelID === channelOption.id)) {
                    await interaction.reply({ content: "H-hey! There aren't any entries to list.." });
                    return;
                }
                await interaction.reply(await getPage(interaction, channelOption?.id ?? null, 1));
                return;
            }
            case "remove": {
                const entry = await LogEvent.getForGuild(interaction.guildID, entryID);
                if (entry === null) {
                    await interaction.reply({ content: "H-hey! That entry doesn't exist.." });
                    return;
                }
                await interaction.reply({
                    content: `Are you sure you want to remove the logging of **${eventName(entry.event)}** in <#${entry.channelID}>?`,
                    components: new ComponentBuilder<MessageActionRow>()
                        .addInteractionButton({ customID: State.new(interaction.user.id, "logging", "remove").with("entry", entry.id).encode(), label: "Yes", style: ButtonColors.GREEN })
                        .addInteractionButton({ customID: State.cancel(interaction.user.id), label: "No", style: ButtonColors.RED })
                        .toJSON(),
                });
                return;
            }
        }
    });
