import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type InteractionContent, type Member, type MessageActionRow, TextableGuildChannelsWithoutThreadsTypes, type Webhook } from "oceanic.js";

import GuildConfig, { type GuildWelcomeModifierName, GuildWelcomeModifierKeys, GuildWelcomeModifiersChoices } from "../../../db/Models/GuildConfig.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { commandMention } from "../../../util/cmd/Registration.ts";
import { emojis } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { isLockable } from "../../../util/Locks.ts";
import State from "../../../util/State.ts";
import { truncate, ucwords } from "../../../util/Strings.ts";
import { webhookPicker } from "../../../util/WebhookSetup.ts";
import { checkWelcome, formatWelcome, MAX_WELCOME, welcomeVariables } from "../../../util/Welcome.ts";

import type MaidBoye from "../../../Client.ts";

const DEFAULT_AVATAR = "https://cdn.discordapp.com/embed/avatars/0.png";
export const badgesLink = "https://github.com/DonovanDMC/MaidBoye/blob/e41e140c7551d4b0417f6471b2c5a36b0a229d1c/src/util/Names.ts#L46-L62";
export const flagsLink = "https://github.com/DonovanDMC/MaidBoye/blob/e41e140c7551d4b0417f6471b2c5a36b0a229d1c/src/util/Names.ts#L482-L485";
const modifierName = (modifier: GuildWelcomeModifierName): string => ucwords(modifier.replaceAll("_", " "));

export async function enableWelcome(this: MaidBoye, interaction: { guildID: string; user: { mention: string } }, channel: string, webhook: Webhook): Promise<InteractionContent> {
    const gConfig = await GuildConfig.get(interaction.guildID);
    await gConfig.setWelcome(webhook.id, webhook.token!, channel, webhook.applicationID === this.user.id);
    const embed = makeEmbed(true).setTitle("Welcome Enabled").setDescription(`The welcome message has been enabled in this channel by ${interaction.user.mention}.`);
    if (webhook.avatar) embed.setThumbnail(webhook.avatarURL()!);
    await this.rest.webhooks.execute(webhook.id, webhook.token!, { embeds: embed.toJSON(true) }).catch(() => null);
    return { content: `Welcome message enabled in <#${channel}> via **${webhook.name ?? webhook.id}**.`, components: [] };
}

export async function welcomeEditor(member: Member): Promise<InteractionContent> {
    return {
        embeds: makeEmbed(true, member)
            .setTitle("Welcome Message Editor")
            .setDescription([
                `The welcome message can be a maximum of ${MAX_WELCOME} characters. The following variables can be used:`,
                ...Object.entries(welcomeVariables(member)).map(([name, value]) => `${emojis.default.dot} **${name}** - ${value}`),
                "",
                `Modifiers like enabling mentions and disabling embeds can be toggled via ${await commandMention("welcome config set-modifier")}. Note that the modifiers apply to both join and leave messages. For ease of use, the toggling of join/leave messages is considered a modifier. Note for [badges](${badgesLink}) and [flags](${flagsLink}), this is the same list that is shown in the member add/remove logging. You can see the possible list by clicking on the respective links.`,
                "Click below to edit the welcome message. A preview will be shown before anything is saved.",
            ].join("\n"))
            .toJSON(true),
        components: new ComponentBuilder<MessageActionRow>()
            .addInteractionButton({ customID: State.new(member.id, "welcome", "edit-message").encode(), label: "Start Editing", style: ButtonColors.GREEN })
            .addInteractionButton({ customID: State.cancel(member.id), label: "Cancel", style: ButtonColors.RED })
            .toJSON(),
    };
}

export default new Command(import.meta.url, "welcome")
    .setDescription("Manage this server's welcome message")
    .setPermissions("user", "MANAGE_GUILD")
    .setPermissions("bot", "MANAGE_CHANNELS", "MANAGE_WEBHOOKS")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "setup").setDescription("Set up the welcome message")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.CHANNEL, "channel").setDescription("The channel to send the welcome message in. Defaults to the current channel.").setChannelTypes(TextableGuildChannelsWithoutThreadsTypes)))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "reset").setDescription("Reset the welcome message configuration"))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND_GROUP, "config").setDescription("Configure the welcome message")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "message").setDescription("Set the welcome message. You will be prompted with a more in-depth editing menu."))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "set-modifier").setDescription("Edit the welcome message modifiers")
            .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "modifier").setDescription("The modifier to change").setChoices(GuildWelcomeModifiersChoices).setRequired())
            .addOption(new Command.Option(ApplicationCommandOptionTypes.BOOLEAN, "value").setDescription("The new value for the modifier").setRequired()))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "get").setDescription("Get the welcome message configuration")))
    .setOptionsParser(interaction => ({
        sub: interaction.data.options.getSubCommand<["config", "get" | "message" | "set-modifier"] | ["reset" | "setup"]>(true),
        channel: interaction.data.options.getChannel("channel") ?? null,
        modifier: interaction.data.options.getString<GuildWelcomeModifierName>("modifier") ?? null,
        value: interaction.data.options.getBoolean("value") ?? null,
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setGuildLookup(true)
    .setExecutor(async function (interaction, { sub: [sub, configSub], channel: channelOption, modifier, value }, gConfig) {
        const enabled = await checkWelcome(this, gConfig);
        const { webhook } = gConfig.welcome;
        const notEnabled = "H-hey! The welcome message is not enabled..";
        switch (configSub ?? sub) {
            case "setup": {
                const channel = channelOption ?? interaction.channel;
                if (!isLockable(channel)) {
                    await interaction.reply({ content: `H-hey! <#${channel.id}> is not a valid textable channel..` });
                    return;
                }
                if (enabled) {
                    await interaction.reply({ content: "H-hey! The welcome message has already been set up. Reset it before changing it" });
                    return;
                }
                const canManage = (channelOption && "appPermissions" in channelOption ? channelOption.appPermissions : interaction.appPermissions).has("MANAGE_WEBHOOKS");
                const picker = await webhookPicker(this, interaction.user.id, "welcome", channel.id, canManage);
                await interaction.reply(picker ?? { content: "H-hey! This channel has the maximum amount of webhooks (**15**), and none of them are usable by us. Keep in mind we can't use webhooks created by other bots. Delete some of them and try again." });
                return;
            }
            case "reset": {
                if (!enabled) {
                    await interaction.reply({ content: notEnabled });
                    return;
                }
                const hook = webhook && gConfig.settings.welcomeWebhookManaged ? await this.rest.webhooks.get(webhook.id, webhook.token).catch(() => null) : null;
                if (hook === null) {
                    await gConfig.resetWelcome();
                    await interaction.reply({ content: "The welcome message has been reset." });
                    return;
                }
                await interaction.reply({
                    embeds: makeEmbed(true, interaction.user)
                        .setTitle("Delete Webhook")
                        .setDescription(`The webhook **${hook.name ?? hook.id}** that was used for the welcome is managed by us, would you like to delete it?`)
                        .setThumbnail(hook.avatarURL() ?? DEFAULT_AVATAR)
                        .toJSON(true),
                    components: new ComponentBuilder<MessageActionRow>()
                        .addInteractionButton({ customID: State.new(interaction.user.id, "welcome", "reset").with("hook", hook.id).encode(), label: "Yes", style: ButtonColors.GREEN })
                        .addInteractionButton({ customID: State.new(interaction.user.id, "welcome", "reset").with("hook", null).encode(), label: "No", style: ButtonColors.BLURPLE })
                        .addInteractionButton({ customID: State.cancel(interaction.user.id), label: "Cancel", style: ButtonColors.RED })
                        .toJSON(),
                });
                return;
            }
            case "message": {
                if (!enabled) {
                    await interaction.reply({ content: notEnabled });
                    return;
                }
                await interaction.reply(await welcomeEditor(interaction.member));
                return;
            }
            case "set-modifier": {
                if (modifier === null || value === null || !GuildWelcomeModifierKeys.includes(modifier)) {
                    await interaction.reply({ content: "H-hey! That isn't a valid modifier.." });
                    return;
                }
                if (!enabled) {
                    await interaction.reply({ content: "H-hey! The welcome message is not enabled, so modifiers can't be edited." });
                    return;
                }
                await gConfig.setWelcomeModifier(modifier, value);
                await interaction.reply({ content: `The modifier **${modifierName(modifier)}** has been ${value ? "enabled" : "disabled"}.` });
                return;
            }
            case "get": {
                if (!enabled || !webhook) {
                    await interaction.reply({ content: notEnabled });
                    return;
                }
                const hook = await this.rest.webhooks.get(webhook.id, webhook.token).catch(() => null);
                await interaction.reply({
                    embeds: makeEmbed(true, interaction.user)
                        .setTitle("Welcome Message Configuration")
                        .setDescription([`Channel: <#${webhook.channelID}>`, `Webhook: ${hook ? `**${hook.name ?? hook.id}**` : "Unknown"}`].join("\n"))
                        .addField("Modifiers", gConfig.welcome.modifiers.map(mod => `${emojis.default.dot} **${modifierName(mod)}**`).join("\n") || "None", false)
                        .addField("Raw Join Message", `\`\`\`\n${gConfig.welcome.joinMessage}\`\`\``, false)
                        .addField("Message Join Preview", truncate(formatWelcome(gConfig, interaction.member, "join").content, 1024), false)
                        .addField("Raw Leave Message", `\`\`\`\n${gConfig.welcome.leaveMessage}\`\`\``, false)
                        .addField("Message Leave Preview", truncate(formatWelcome(gConfig, interaction.member, "leave").content, 1024), false)
                        .setThumbnail(hook?.avatarURL() ?? DEFAULT_AVATAR)
                        .toJSON(true),
                });
                return;
            }
        }
    });
