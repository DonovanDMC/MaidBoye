import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type InteractionContent, type MessageActionRow, TextableGuildChannelsWithoutThreadsTypes, type Webhook } from "oceanic.js";

import GuildConfig, { ModlogSettingChoices, type ModlogSettingKeys, ModlogSettingNames } from "../../../db/Models/GuildConfig.ts";
import ModLog from "../../../db/Models/ModLog.ts";
import { t } from "../../../i18n/index.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { emojis } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { isLockable } from "../../../util/Locks.ts";
import { discordTime } from "../../../util/Moderation.ts";
import { checkModLog } from "../../../util/ModLog.ts";
import State from "../../../util/State.ts";
import { truncate } from "../../../util/Strings.ts";
import { webhookPicker } from "../../../util/WebhookSetup.ts";

import type MaidBoye from "../../../Client.ts";

type ModlogSetting = typeof ModlogSettingKeys[number];
const DEFAULT_AVATAR = "https://cdn.discordapp.com/embed/avatars/0.png";

export async function enableModlog(this: MaidBoye, interaction: { guildID: string; user: { mention: string } }, channel: string, webhook: Webhook): Promise<InteractionContent> {
    const gConfig = await GuildConfig.get(interaction.guildID);
    await gConfig.setModLog(webhook.id, webhook.token!, channel, webhook.applicationID === this.user.id);
    const embed = makeEmbed(true).setTitle(t("commands.modlog.enabledTitle")).setDescription(t("commands.modlog.enabledBody", interaction.user.mention));
    if (webhook.avatar) embed.setThumbnail(webhook.avatarURL()!);
    await this.rest.webhooks.execute(webhook.id, webhook.token!, { embeds: embed.toJSON(true) }).catch(() => null);
    return { content: t("commands.modlog.enabled", channel, webhook.name ?? webhook.id), components: [] };
}

const caseOption = (): InstanceType<typeof Command.Option> => new Command.Option(ApplicationCommandOptionTypes.INTEGER, "case").setAutocomplete().setRequired();

export default new Command(import.meta.url, "modlog")
    .setPermissions("user", "MANAGE_GUILD")
    .setPermissions("bot", "MANAGE_CHANNELS", "MANAGE_WEBHOOKS")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND_GROUP, "config")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "setup")
            .addOption(new Command.Option(ApplicationCommandOptionTypes.CHANNEL, "channel").setChannelTypes(TextableGuildChannelsWithoutThreadsTypes)))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "reset"))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "get"))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "set")
            .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "setting").setChoices(ModlogSettingChoices).setRequired())
            .addOption(new Command.Option(ApplicationCommandOptionTypes.BOOLEAN, "value").setRequired())))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "edit-case")
        .addOption(caseOption())
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "reason").setMinMax(1, 500))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.BOOLEAN, "reason-hidden")))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "delete-case")
        .addOption(caseOption()))
    .setOptionsParser(interaction => ({
        sub: interaction.data.options.getSubCommand<["config", "get" | "reset" | "set" | "setup"] | ["delete-case"] | ["edit-case"]>(true),
        channel: interaction.data.options.getChannel("channel") ?? null,
        setting: interaction.data.options.getString<ModlogSetting>("setting") ?? null,
        value: interaction.data.options.getBoolean("value") ?? null,
        caseID: interaction.data.options.getInteger("case") ?? null,
        reason: interaction.data.options.getString("reason"),
        reasonHidden: interaction.data.options.getBoolean("reason-hidden"),
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setGuildLookup(true)
    .setExecutor(async function (interaction, { sub: [sub, configSub], channel: channelOption, setting, value, caseID, reason, reasonHidden }, gConfig) {
        const enabled = await checkModLog(this, gConfig);
        const admin = interaction.member.permissions.has("ADMINISTRATOR");
        const { webhook } = gConfig.modlog;
        switch (configSub ?? sub) {
            case "setup": {
                const channel = channelOption ?? interaction.channel;
                if (!isLockable(channel)) {
                    await interaction.reply({ content: t("webhooks.badChannel", channel.id) });
                    return;
                }
                if (enabled) {
                    await interaction.reply({ content: t("commands.modlog.alreadySetUp") });
                    return;
                }
                const canManage = (channelOption && "appPermissions" in channelOption ? channelOption.appPermissions : interaction.appPermissions).has("MANAGE_WEBHOOKS");
                const picker = await webhookPicker(this, interaction.user.id, "modlog", channel.id, canManage);
                await interaction.reply(picker ?? { content: t("webhooks.noRoom") });
                return;
            }
            case "reset": {
                if (!enabled) {
                    await interaction.reply({ content: t("commands.modlog.notEnabled") });
                    return;
                }
                const hook = webhook && gConfig.settings.modlogWebhookManaged ? await this.rest.webhooks.get(webhook.id, webhook.token).catch(() => null) : null;
                if (hook === null) {
                    await gConfig.resetModLog();
                    await interaction.reply({ content: t("commands.modlog.reset") });
                    return;
                }
                await interaction.reply({
                    embeds: makeEmbed(true, interaction.user)
                        .setTitle(t("webhooks.deleteTitle"))
                        .setDescription(t("webhooks.delete", hook.name ?? hook.id, "modlog"))
                        .setThumbnail(hook.avatarURL() ?? DEFAULT_AVATAR)
                        .toJSON(true),
                    components: new ComponentBuilder<MessageActionRow>()
                        .addInteractionButton({ customID: State.new(interaction.user.id, "modlog", "reset").with("hook", hook.id).encode(), label: t("common.buttons.yes"), style: ButtonColors.GREEN })
                        .addInteractionButton({ customID: State.new(interaction.user.id, "modlog", "reset").with("hook", null).encode(), label: t("common.buttons.no"), style: ButtonColors.BLURPLE })
                        .addInteractionButton({ customID: State.cancel(interaction.user.id), label: t("common.buttons.cancel"), style: ButtonColors.RED })
                        .toJSON(),
                });
                return;
            }
            case "get": {
                if (!enabled || !webhook) {
                    await interaction.reply({ content: t("commands.modlog.notEnabled") });
                    return;
                }
                const hook = await this.rest.webhooks.get(webhook.id, webhook.token).catch(() => null);
                const on: Record<ModlogSetting, boolean> = {
                    MODLOG_CASE_DELETING_ENABLED: gConfig.settings.modlogCaseDeletingEnabled,
                    MODLOG_CASE_EDITING_ENABLED: gConfig.settings.modlogCaseEditingEnabled,
                    MODLOG_MODIFY_OTHERS_CASES_ENABLED: gConfig.settings.modlogModifyOthersCasesEnabled,
                };
                await interaction.reply({
                    embeds: makeEmbed(true, interaction.user)
                        .setTitle(t("commands.modlog.configTitle"))
                        .setDescription([
                            t("webhooks.channel", webhook.channelID),
                            t("webhooks.webhook", hook ? hook.name ?? hook.id : null),
                            t("commands.modlog.settings"),
                            ...(Object.entries(ModlogSettingNames) as Array<[ModlogSetting, string]>).map(([key, name]) => t("commands.modlog.setting", emojis.default.dot, name, on[key])),
                        ].join("\n"))
                        .setThumbnail(hook?.avatarURL() ?? DEFAULT_AVATAR)
                        .toJSON(true),
                });
                return;
            }
            case "set": {
                if (!enabled) {
                    await interaction.reply({ content: t("commands.modlog.cantSet") });
                    return;
                }
                if (setting === null || value === null || !(setting in ModlogSettingNames)) {
                    await interaction.reply({ content: t("commands.modlog.badSetting") });
                    return;
                }
                await gConfig.setSetting(setting, value);
                await interaction.reply({ content: t("commands.modlog.set", ModlogSettingNames[setting], value) });
                return;
            }
            case "edit-case": {
                if (!enabled || !webhook) {
                    await interaction.reply({ content: t("commands.modlog.cantEdit") });
                    return;
                }
                if (!admin && !gConfig.modlog.caseEditingEnabled) {
                    await interaction.reply({ content: t("commands.modlog.editingDisabled") });
                    return;
                }
                if (reason === undefined && reasonHidden === undefined) {
                    await interaction.reply({ content: t("commands.modlog.nothingToEdit") });
                    return;
                }
                if (reasonHidden !== undefined && !admin) {
                    await interaction.reply({ content: t("commands.modlog.adminToEdit") });
                    return;
                }
                const modCase = await ModLog.getCase(interaction.guildID, caseID!);
                if (!modCase || modCase.deleted) {
                    await interaction.reply({ content: modCase ? t("commands.modlog.caseDeleted") : t("commands.modlog.caseNotFound") });
                    return;
                }
                if (reason !== undefined) {
                    // admins too, an edit would look like it came from us
                    if (modCase.blameID === null || modCase.blameID === this.user.id) {
                        await interaction.reply({ content: t("commands.modlog.automatic") });
                        return;
                    }
                    if (!admin && modCase.blameID !== interaction.member.id && !gConfig.modlog.modifyOthersCasesEnabled) {
                        await interaction.reply({ content: t("commands.modlog.notYoursEdit") });
                        return;
                    }
                }
                const newReason = reason === undefined ? modCase.reason : truncate(reason, 500);
                const hidden = reasonHidden ?? modCase.reasonHidden;
                let messageUpdated = false;
                const message = await modCase.getMessage(this);
                if (message?.webhookID === webhook.id && message.embeds[0]) {
                    const old = message.embeds[0];
                    const footer = (old.footer?.text ?? "").replace(t("modlog.hiddenFooter"), "") + (hidden ? t("modlog.hiddenFooter") : "");
                    const description = (old.description ?? "").split("\n")
                        .filter(line => !line.startsWith(t("commands.modlog.lastEditPrefix")))
                        .map(line => line.startsWith(t("modlog.reasonPrefix")) ? t("modlog.reason", `**${hidden ? t("modlog.hidden") : newReason ?? t("common.noReason")}**`) : line);
                    description.push(t("commands.modlog.lastEdit", interaction.user.id, discordTime(Date.now(), "f")));
                    messageUpdated = await this.rest.webhooks.editMessage(webhook.id, webhook.token, message.id, {
                        embeds: makeEmbed(false, undefined, old).setDescription(description.join("\n")).setFooter(footer, old.footer?.iconURL).toJSON(true),
                    }).then(() => true, () => false);
                }
                await modCase.edit({ updated_by: interaction.user.id, reason: newReason, reason_hidden: hidden });
                await interaction.reply({ content: t("commands.modlog.updated", caseID!, messageUpdated) });
                return;
            }
            case "delete-case": {
                if (!enabled || !webhook) {
                    await interaction.reply({ content: t("commands.modlog.cantDelete") });
                    return;
                }
                if (!admin && !gConfig.modlog.caseDeletingEnabled) {
                    await interaction.reply({ content: t("commands.modlog.deletingDisabled") });
                    return;
                }
                const modCase = await ModLog.getCase(interaction.guildID, caseID!);
                if (!modCase || modCase.deleted) {
                    await interaction.reply({ content: modCase ? t("commands.modlog.caseDeleted") : t("commands.modlog.caseNotFound") });
                    return;
                }
                if (!admin && modCase.blameID !== interaction.member.id && !gConfig.modlog.modifyOthersCasesEnabled) {
                    await interaction.reply({ content: t("commands.modlog.notYoursDelete") });
                    return;
                }
                const message = await modCase.getMessage(this);
                const messageDeleted = message?.webhookID === webhook.id && await this.rest.webhooks.deleteMessage(webhook.id, webhook.token, message.id).then(() => true, () => false);
                await modCase.edit({ updated_by: interaction.user.id, deleted: true });
                await interaction.reply({ content: t("commands.modlog.deleted", caseID!, messageDeleted) });
            }
        }
    });
