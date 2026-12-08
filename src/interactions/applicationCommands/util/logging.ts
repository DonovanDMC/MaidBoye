import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type InteractionContent, type MessageActionRow, TextableGuildChannelsWithoutThreadsTypes, type Webhook } from "oceanic.js";

import LogEvent, { LogCategories, LogCategoriesChoices, LogEvents, LogEventsAllValue } from "../../../db/Models/LogEvent.ts";
import { t } from "../../../i18n/index.ts";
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
    if (event === undefined) return { content: t("commands.logging.badEvent"), components: [] };
    if (event === LogEvents.INVITE_TRACKING) {
        if (!interaction.guild.clientMember.permissions.has("MANAGE_GUILD")) return { content: t("commands.logging.invitePermission"), components: [] };
        await seedInvites(interaction.guild);
    }
    const entry = await LogEvent.create({ event, channel_id: channel, webhook_id: webhook.id, webhook_token: webhook.token!, guild_id: interaction.guildID });
    if (event === LogEvents.ALL) {
        for (const other of await LogEvent.getAll(interaction.guildID)) {
            if (other.channelID === channel && other.id !== entry.id) await other.delete();
        }
    }
    const embed = makeEmbed(true).setTitle(t("commands.logging.enabledTitle")).setDescription(t("commands.logging.enabledBody", eventName(event), interaction.user.mention));
    if (webhook.avatar) embed.setThumbnail(webhook.avatarURL()!);
    await this.rest.webhooks.execute(webhook.id, webhook.token!, { embeds: embed.toJSON(true) }).catch(() => null);
    return { content: t("commands.logging.enabled", eventName(event), channel, webhook.name ?? webhook.id), components: [] };
}

export async function getPage(interaction: CommandInteraction<ValidLocation.GUILD> | ComponentInteraction<ValidLocation.GUILD>, channel: string | null, page: number): Promise<InteractionContent> {
    const entries = (await LogEvent.getAll(interaction.guildID)).filter(entry => channel === null || entry.channelID === channel);
    const pages = Math.max(1, Math.ceil(entries.length / PER_PAGE));
    page = Math.min(Math.max(page, 1), pages);
    const nav = (dir: -1 | 1): string => State.new(interaction.user.id, "logging", "nav").with("channel", channel).with("page", page).with("dir", dir).encode();
    return {
        embeds: makeEmbed(true, interaction.user)
            .setDescription(entries.slice((page - 1) * PER_PAGE, page * PER_PAGE).map(entry => t("commands.logging.entry", eventName(entry.event), entry.channelID)).join("\n") || t("commands.logging.empty"))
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

const channelOption = (): InstanceType<typeof Command.Option> => new Command.Option(ApplicationCommandOptionTypes.CHANNEL, "channel").setChannelTypes(TextableGuildChannelsWithoutThreadsTypes);

export default new Command(import.meta.url, "logging")
    .setPermissions("user", "MANAGE_GUILD")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "add")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "category").setRequired().setChoices(LogCategoriesChoices))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "event").setRequired().setAutocomplete())
        .addOption(channelOption()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "clear")
        .addOption(channelOption()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "list")
        .addOption(channelOption()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "remove")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "entry").setRequired().setAutocomplete()))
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
            await interaction.reply({ content: t("webhooks.badChannel", channelOption.id) });
            return;
        }
        switch (sub) {
            case "add": {
                const channel = channelOption ?? interaction.channel;
                const event = parseEvent(rawEvent);
                if (event === undefined || (category !== null && !LogCategories[category].includes(event))) {
                    await interaction.reply({ content: t("commands.logging.badEvent") });
                    return;
                }
                const total = await LogEvent.getCount(interaction.guildID);
                const entries = await LogEvent.getAll(interaction.guildID);
                const same = entries.filter(entry => entry.event === event);
                if (total >= LogEvent.MAX_EVENTS) {
                    await interaction.reply({ content: t("commands.logging.tooMany", LogEvent.MAX_EVENTS, t("commands.logging.allNote", LogEventsAllValue)) });
                    return;
                }
                if (event === LogEvents.ALL && same.length !== 0) {
                    await interaction.reply({ content: t("commands.logging.oneAll") });
                    return;
                }
                if (same.length >= LogEvent.MAX_EVENTS_PER_TYPE) {
                    await interaction.reply({ content: t("commands.logging.tooManyOf", eventName(event)) });
                    return;
                }
                if (same.some(entry => entry.channelID === channel.id)) {
                    await interaction.reply({ content: t("commands.logging.already", eventName(event), channel.id) });
                    return;
                }
                const permissions = channelOption && "appPermissions" in channelOption ? channelOption.appPermissions : interaction.appPermissions;
                if (event === LogEvents.INVITE_TRACKING && !interaction.guild.clientMember.permissions.has("MANAGE_GUILD")) {
                    await interaction.reply({ content: t("commands.logging.invitePermission") });
                    return;
                }
                if (total + (event === LogEvents.ALL ? LogEventsAllValue : 1) > LogEvent.MAX_EVENTS) {
                    await interaction.reply({ content: t("commands.logging.wouldBeTooMany", LogEvent.MAX_EVENTS, t("commands.logging.allNote", LogEventsAllValue)) });
                    return;
                }
                const picker = await webhookPicker(this, interaction.user.id, "logging", channel.id, permissions.has("MANAGE_WEBHOOKS"), {
                    extra: { event },
                    prompt: t("commands.logging.prompt", eventName(event), channel.id),
                });
                await interaction.reply(picker ?? { content: t("webhooks.noRoom") });
                return;
            }
            case "clear": {
                const count = (await LogEvent.getAll(interaction.guildID)).filter(entry => channelOption === null || entry.channelID === channelOption.id).length;
                if (count === 0) {
                    await interaction.reply({ content: t("commands.logging.empty") });
                    return;
                }
                await interaction.reply({
                    content: t("commands.logging.confirmClear", count, channelOption ? channelOption.id : null),
                    components: new ComponentBuilder<MessageActionRow>()
                        .addInteractionButton({ customID: State.new(interaction.user.id, "logging", "clear").with("channel", channelOption?.id ?? null).encode(), label: t("common.buttons.yes"), style: ButtonColors.GREEN })
                        .addInteractionButton({ customID: State.cancel(interaction.user.id), label: t("common.buttons.no"), style: ButtonColors.RED })
                        .toJSON(),
                });
                return;
            }
            case "list": {
                if (!(await LogEvent.getAll(interaction.guildID)).some(entry => channelOption === null || entry.channelID === channelOption.id)) {
                    await interaction.reply({ content: t("commands.logging.empty") });
                    return;
                }
                await interaction.reply(await getPage(interaction, channelOption?.id ?? null, 1));
                return;
            }
            case "remove": {
                const entry = await LogEvent.getForGuild(interaction.guildID, entryID);
                if (entry === null) {
                    await interaction.reply({ content: t("commands.logging.notFound") });
                    return;
                }
                await interaction.reply({
                    content: t("commands.logging.confirmRemove", eventName(entry.event), entry.channelID),
                    components: new ComponentBuilder<MessageActionRow>()
                        .addInteractionButton({ customID: State.new(interaction.user.id, "logging", "remove").with("entry", entry.id).encode(), label: t("common.buttons.yes"), style: ButtonColors.GREEN })
                        .addInteractionButton({ customID: State.cancel(interaction.user.id), label: t("common.buttons.no"), style: ButtonColors.RED })
                        .toJSON(),
                });
                return;
            }
        }
    });
