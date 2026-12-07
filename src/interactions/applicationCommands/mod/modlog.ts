import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type InteractionContent, type MessageActionRow, TextableGuildChannelsWithoutThreadsTypes, type Webhook } from "oceanic.js";

import GuildConfig, { ModlogSettingChoices, type ModlogSettingKeys, ModlogSettingNames } from "../../../db/Models/GuildConfig.ts";
import ModLog from "../../../db/Models/ModLog.ts";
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
    const embed = makeEmbed(true).setTitle("ModLog Enabled").setDescription(`The modlog has been enabled in this channel by ${interaction.user.mention}.`);
    if (webhook.avatar) embed.setThumbnail(webhook.avatarURL()!);
    await this.rest.webhooks.execute(webhook.id, webhook.token!, { embeds: embed.toJSON(true) }).catch(() => null);
    return { content: `ModLog enabled in <#${channel}> via **${webhook.name ?? webhook.id}**.`, components: [] };
}

const caseOption = (verb: string): InstanceType<typeof Command.Option> => new Command.Option(ApplicationCommandOptionTypes.INTEGER, "case").setDescription(`The case to ${verb}`).setAutocomplete().setRequired();

export default new Command(import.meta.url, "modlog")
    .setDescription("Manage this server's modlog")
    .setPermissions("user", "MANAGE_GUILD")
    .setPermissions("bot", "MANAGE_CHANNELS", "MANAGE_WEBHOOKS")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND_GROUP, "config").setDescription("Configure the modlog")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "setup").setDescription("Set the webhook used for the modlog")
            .addOption(new Command.Option(ApplicationCommandOptionTypes.CHANNEL, "channel").setDescription("The channel to setup the modlog in. Defaults to the current channel.").setChannelTypes(TextableGuildChannelsWithoutThreadsTypes)))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "reset").setDescription("Reset the modlog configuration"))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "get").setDescription("Get the current modlog configuration"))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "set").setDescription("Set a modlog setting")
            .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "setting").setDescription("The setting to edit. Administrators bypass all of these").setChoices(ModlogSettingChoices).setRequired())
            .addOption(new Command.Option(ApplicationCommandOptionTypes.BOOLEAN, "value").setDescription("The value of the setting").setRequired())))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "edit-case").setDescription("Edit the reason of an existing case")
        .addOption(caseOption("edit"))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "reason").setDescription("The new reason for the case").setMinMax(1, 500))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.BOOLEAN, "reason-hidden").setDescription("If we should hide the reason from non-moderators (permission: MANAGE_GUILD)")))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "delete-case").setDescription("Delete an existing case")
        .addOption(caseOption("delete")))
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
                    await interaction.reply({ content: `H-hey! <#${channel.id}> is not a valid textable channel..` });
                    return;
                }
                if (enabled) {
                    await interaction.reply({ content: "H-hey! The modlog has already been set up. Reset it before changing it" });
                    return;
                }
                const canManage = (channelOption && "appPermissions" in channelOption ? channelOption.appPermissions : interaction.appPermissions).has("MANAGE_WEBHOOKS");
                const picker = await webhookPicker(this, interaction.user.id, "modlog", channel.id, canManage);
                await interaction.reply(picker ?? { content: "H-hey! This channel has the maximum amount of webhooks (**15**), and none of them are usable by us. Keep in mind we can't use webhooks created by other bots. Delete some of them and try again." });
                return;
            }
            case "reset": {
                if (!enabled) {
                    await interaction.reply({ content: "H-hey! The modlog is not enabled.." });
                    return;
                }
                const hook = webhook && gConfig.settings.modlogWebhookManaged ? await this.rest.webhooks.get(webhook.id, webhook.token).catch(() => null) : null;
                if (hook === null) {
                    await gConfig.resetModLog();
                    await interaction.reply({ content: "The modlog has been reset." });
                    return;
                }
                await interaction.reply({
                    embeds: makeEmbed(true, interaction.user)
                        .setTitle("Delete Webhook")
                        .setDescription(`The webhook **${hook.name ?? hook.id}** that was used for the modlog is managed by us, would you like to delete it?`)
                        .setThumbnail(hook.avatarURL() ?? DEFAULT_AVATAR)
                        .toJSON(true),
                    components: new ComponentBuilder<MessageActionRow>()
                        .addInteractionButton({ customID: State.new(interaction.user.id, "modlog", "reset").with("hook", hook.id).encode(), label: "Yes", style: ButtonColors.GREEN })
                        .addInteractionButton({ customID: State.new(interaction.user.id, "modlog", "reset").with("hook", null).encode(), label: "No", style: ButtonColors.BLURPLE })
                        .addInteractionButton({ customID: State.cancel(interaction.user.id), label: "Cancel", style: ButtonColors.RED })
                        .toJSON(),
                });
                return;
            }
            case "get": {
                if (!enabled || !webhook) {
                    await interaction.reply({ content: "H-hey! The modlog isn't enabled in this server.." });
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
                        .setTitle("Modlog Configuration")
                        .setDescription([
                            `Channel: <#${webhook.channelID}>`,
                            `Webhook: ${hook ? `**${hook.name ?? hook.id}**` : "Unknown"}`,
                            "**Settings**:",
                            ...(Object.entries(ModlogSettingNames) as Array<[ModlogSetting, string]>).map(([key, name]) => `${emojis.default.dot} ${name}: ${on[key] ? "Enabled" : "Disabled"}`),
                        ].join("\n"))
                        .setThumbnail(hook?.avatarURL() ?? DEFAULT_AVATAR)
                        .toJSON(true),
                });
                return;
            }
            case "set": {
                if (!enabled) {
                    await interaction.reply({ content: "H-hey! The modlog isn't enabled in this server, so settings can't be changed." });
                    return;
                }
                if (setting === null || value === null || !(setting in ModlogSettingNames)) {
                    await interaction.reply({ content: "H-hey! That isn't a valid setting.." });
                    return;
                }
                await gConfig.setSetting(setting, value);
                await interaction.reply({ content: `The setting **${ModlogSettingNames[setting]}** has been ${value ? "enabled" : "disabled"}.` });
                return;
            }
            case "edit-case": {
                if (!enabled || !webhook) {
                    await interaction.reply({ content: "H-hey! The modlog isn't enabled in this server, so cases can't be edited" });
                    return;
                }
                if (!admin && !gConfig.modlog.caseEditingEnabled) {
                    await interaction.reply({ content: "H-hey! Case editing is disabled in this server" });
                    return;
                }
                if (reason === undefined && reasonHidden === undefined) {
                    await interaction.reply({ content: "H-hey! You need to provide something to edit.." });
                    return;
                }
                if (reasonHidden !== undefined && !admin) {
                    await interaction.reply({ content: "H-hey! You must be an administrator to edit that on existing cases." });
                    return;
                }
                const modCase = await ModLog.getCase(interaction.guildID, caseID!);
                if (!modCase || modCase.deleted) {
                    await interaction.reply({ content: modCase ? "H-hey! That case has been deleted.." : "H-hey! I couldn't find that case.." });
                    return;
                }
                if (reason !== undefined) {
                    // admins too, an edit would look like it came from us
                    if (modCase.blameID === null || modCase.blameID === this.user.id) {
                        await interaction.reply({ content: "The reason for cases relating to automatic actions cannot be edited." });
                        return;
                    }
                    if (!admin && modCase.blameID !== interaction.member.id && !gConfig.modlog.modifyOthersCasesEnabled) {
                        await interaction.reply({ content: "H-hey! You can't edit cases that aren't yours" });
                        return;
                    }
                }
                const newReason = reason === undefined ? modCase.reason : truncate(reason, 500);
                const hidden = reasonHidden ?? modCase.reasonHidden;
                let messageUpdated = false;
                const message = await modCase.getMessage(this);
                if (message?.webhookID === webhook.id && message.embeds[0]) {
                    const old = message.embeds[0];
                    const footer = (old.footer?.text ?? "").replace(" | Reason Hidden", "") + (hidden ? " | Reason Hidden" : "");
                    const description = (old.description ?? "").split("\n")
                        .filter(line => !line.startsWith("Last Edit"))
                        .map(line => line.startsWith("Reason: ") ? `Reason: **${hidden ? "[HIDDEN]" : newReason ?? "None Provided"}**` : line);
                    description.push(`Last Edit: by <@${interaction.user.id}> at ${discordTime(Date.now(), "f")}`);
                    messageUpdated = await this.rest.webhooks.editMessage(webhook.id, webhook.token, message.id, {
                        embeds: makeEmbed(false, undefined, old).setDescription(description.join("\n")).setFooter(footer, old.footer?.iconURL).toJSON(true),
                    }).then(() => true, () => false);
                }
                await modCase.edit({ updated_by: interaction.user.id, reason: newReason, reason_hidden: hidden });
                await interaction.reply({ content: `Case #${caseID!} has been updated.${messageUpdated ? "" : " Due to a lookup failure, the modlog message has not been edited."}` });
                return;
            }
            case "delete-case": {
                if (!enabled || !webhook) {
                    await interaction.reply({ content: "H-hey! The modlog isn't enabled in this server, so cases can't be deleted" });
                    return;
                }
                if (!admin && !gConfig.modlog.caseDeletingEnabled) {
                    await interaction.reply({ content: "H-hey! Case deleting is disabled in this server" });
                    return;
                }
                const modCase = await ModLog.getCase(interaction.guildID, caseID!);
                if (!modCase || modCase.deleted) {
                    await interaction.reply({ content: modCase ? "H-hey! That case has been deleted.." : "H-hey! I couldn't find that case.." });
                    return;
                }
                if (!admin && modCase.blameID !== interaction.member.id && !gConfig.modlog.modifyOthersCasesEnabled) {
                    await interaction.reply({ content: "H-hey! You can't delete cases that aren't yours" });
                    return;
                }
                const message = await modCase.getMessage(this);
                const messageDeleted = message?.webhookID === webhook.id && await this.rest.webhooks.deleteMessage(webhook.id, webhook.token, message.id).then(() => true, () => false);
                await modCase.edit({ updated_by: interaction.user.id, deleted: true });
                await interaction.reply({ content: `Case #${caseID!} has been deleted.${messageDeleted ? "" : " Due to a lookup failure, the modlog message has not been deleted."}` });
            }
        }
    });
