import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type InteractionContent, type Member, type MessageActionRow, TextableGuildChannelsWithoutThreadsTypes, type Webhook } from "oceanic.js";

import GuildConfig, { type GuildWelcomeModifierName, GuildWelcomeModifierKeys, GuildWelcomeModifiersChoices } from "../../../db/Models/GuildConfig.ts";
import { t } from "../../../i18n/index.ts";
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
    const embed = makeEmbed(true).setTitle(t("commands.welcome.enabledTitle")).setDescription(t("commands.welcome.enabledBody", interaction.user.mention));
    if (webhook.avatar) embed.setThumbnail(webhook.avatarURL()!);
    await this.rest.webhooks.execute(webhook.id, webhook.token!, { embeds: embed.toJSON(true) }).catch(() => null);
    return { content: t("commands.welcome.enabled", channel, webhook.name ?? webhook.id), components: [] };
}

export async function welcomeEditor(member: Member): Promise<InteractionContent> {
    return {
        embeds: makeEmbed(true, member)
            .setTitle(t("commands.welcome.editorTitle"))
            .setDescription([
                t("commands.welcome.editorIntro", MAX_WELCOME),
                ...Object.entries(welcomeVariables(member)).map(([name, value]) => `${emojis.default.dot} **${name}** - ${value}`),
                "",
                t("commands.welcome.editorModifiers", await commandMention("welcome config set-modifier"), badgesLink, flagsLink),
                t("commands.welcome.editorStart"),
            ].join("\n"))
            .toJSON(true),
        components: new ComponentBuilder<MessageActionRow>()
            .addInteractionButton({ customID: State.new(member.id, "welcome", "edit-message").encode(), label: t("commands.welcome.startEditing"), style: ButtonColors.GREEN })
            .addInteractionButton({ customID: State.cancel(member.id), label: t("common.buttons.cancel"), style: ButtonColors.RED })
            .toJSON(),
    };
}

export default new Command(import.meta.url, "welcome")
    .setPermissions("user", "MANAGE_GUILD")
    .setPermissions("bot", "MANAGE_CHANNELS", "MANAGE_WEBHOOKS")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "setup")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.CHANNEL, "channel").setChannelTypes(TextableGuildChannelsWithoutThreadsTypes)))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "reset"))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND_GROUP, "config")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "message"))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "set-modifier")
            .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "modifier").setChoices(GuildWelcomeModifiersChoices).setRequired())
            .addOption(new Command.Option(ApplicationCommandOptionTypes.BOOLEAN, "value").setRequired()))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "get")))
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
        const notEnabled = t("commands.welcome.notEnabled");
        switch (configSub ?? sub) {
            case "setup": {
                const channel = channelOption ?? interaction.channel;
                if (!isLockable(channel)) {
                    await interaction.reply({ content: t("webhooks.badChannel", channel.id) });
                    return;
                }
                if (enabled) {
                    await interaction.reply({ content: t("commands.welcome.alreadySetUp") });
                    return;
                }
                const canManage = (channelOption && "appPermissions" in channelOption ? channelOption.appPermissions : interaction.appPermissions).has("MANAGE_WEBHOOKS");
                const picker = await webhookPicker(this, interaction.user.id, "welcome", channel.id, canManage);
                await interaction.reply(picker ?? { content: t("webhooks.noRoom") });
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
                    await interaction.reply({ content: t("commands.welcome.reset") });
                    return;
                }
                await interaction.reply({
                    embeds: makeEmbed(true, interaction.user)
                        .setTitle(t("webhooks.deleteTitle"))
                        .setDescription(t("webhooks.delete", hook.name ?? hook.id, t("commands.welcome.what")))
                        .setThumbnail(hook.avatarURL() ?? DEFAULT_AVATAR)
                        .toJSON(true),
                    components: new ComponentBuilder<MessageActionRow>()
                        .addInteractionButton({ customID: State.new(interaction.user.id, "welcome", "reset").with("hook", hook.id).encode(), label: t("common.buttons.yes"), style: ButtonColors.GREEN })
                        .addInteractionButton({ customID: State.new(interaction.user.id, "welcome", "reset").with("hook", null).encode(), label: t("common.buttons.no"), style: ButtonColors.BLURPLE })
                        .addInteractionButton({ customID: State.cancel(interaction.user.id), label: t("common.buttons.cancel"), style: ButtonColors.RED })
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
                    await interaction.reply({ content: t("commands.welcome.badModifier") });
                    return;
                }
                if (!enabled) {
                    await interaction.reply({ content: t("commands.welcome.cantModify") });
                    return;
                }
                await gConfig.setWelcomeModifier(modifier, value);
                await interaction.reply({ content: t("commands.welcome.modifierSet", modifierName(modifier), value) });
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
                        .setTitle(t("commands.welcome.configTitle"))
                        .setDescription([t("webhooks.channel", webhook.channelID), t("webhooks.webhook", hook ? hook.name ?? hook.id : null)].join("\n"))
                        .addField(t("commands.welcome.modifiers"), gConfig.welcome.modifiers.map(mod => `${emojis.default.dot} **${modifierName(mod)}**`).join("\n") || t("common.none"), false)
                        .addField(t("commands.welcome.rawJoin"), `\`\`\`\n${gConfig.welcome.joinMessage}\`\`\``, false)
                        .addField(t("commands.welcome.joinPreview"), truncate(formatWelcome(gConfig, interaction.member, "join").content, 1024), false)
                        .addField(t("commands.welcome.rawLeave"), `\`\`\`\n${gConfig.welcome.leaveMessage}\`\`\``, false)
                        .addField(t("commands.welcome.leavePreview"), truncate(formatWelcome(gConfig, interaction.member, "leave").content, 1024), false)
                        .setThumbnail(hook?.avatarURL() ?? DEFAULT_AVATAR)
                        .toJSON(true),
                });
                return;
            }
        }
    });
