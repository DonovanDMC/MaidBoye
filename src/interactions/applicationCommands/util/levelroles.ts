import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type InteractionContent, type MessageActionRow } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command, { type CommandInteraction, type ComponentInteraction, ValidLocation } from "../../../util/cmd/Command.ts";
import { emojis } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { aboveRole, unassignable } from "../../../util/Moderation.ts";
import State from "../../../util/State.ts";

import type MaidBoye from "../../../Client.ts";
import type GuildConfig from "../../../db/Models/GuildConfig.ts";

const PER_PAGE = 10;
const MAX_ROLES = 25;

export async function getPage(this: MaidBoye, interaction: CommandInteraction<ValidLocation.GUILD> | ComponentInteraction<ValidLocation.GUILD>, gConfig: GuildConfig, page: number): Promise<InteractionContent> {
    const roles = gConfig.levelingRoles;
    const pages = Math.max(1, Math.ceil(roles.length / PER_PAGE));
    page = Math.min(Math.max(page, 1), pages);
    const nav = (to: number): string => State.new(interaction.user.id, "levelroles", "nav").with("page", to).encode();
    return {
        embeds: makeEmbed(true, interaction.user)
            .setTitle(t("commands.levelroles.title"))
            .setDescription(roles.slice((page - 1) * PER_PAGE, page * PER_PAGE).map(([role, level]) => t("commands.levelroles.line", role, level)).join("\n") || t("commands.levelroles.empty"))
            .setFooter(t("common.page", page, pages))
            .toJSON(true),
        components: new ComponentBuilder<MessageActionRow>()
            .addInteractionButton({ customID: nav(page - 1), disabled: page <= 1, emoji: ComponentBuilder.emojiToPartial(emojis.default.back, "default"), label: t("common.buttons.previous"), style: ButtonColors.BLURPLE })
            .addInteractionButton({ customID: State.exit(interaction.user.id), emoji: ComponentBuilder.emojiToPartial(emojis.default.x, "default"), label: t("common.buttons.exit"), style: ButtonColors.RED })
            .addInteractionButton({ customID: nav(page + 1), disabled: page >= pages, emoji: ComponentBuilder.emojiToPartial(emojis.default.next, "default"), label: t("common.buttons.next"), style: ButtonColors.BLURPLE })
            .toJSON(),
    };
}

export default new Command(import.meta.url, "levelroles")
    .setPermissions("user", "MANAGE_ROLES")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "add")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.ROLE, "role").setRequired())
        .addOption(new Command.Option(ApplicationCommandOptionTypes.INTEGER, "level").setMinMax(1, 5000).setRequired()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "remove")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.ROLE, "role").setRequired()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "list"))
    .setOptionsParser(interaction => ({
        sub: interaction.data.options.getSubCommand<["add" | "list" | "remove"]>(true)[0],
        role: interaction.data.options.getRole("role") ?? null,
        level: interaction.data.options.getInteger("level") ?? 0,
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setGuildLookup(true)
    .setAck("ephemeral")
    .setExecutor(async function (interaction, { sub, role, level }, gConfig) {
        switch (sub) {
            case "add": {
                if (role === null) return;
                if (gConfig.levelingRoles.length >= MAX_ROLES) {
                    await interaction.reply({ content: t("commands.levelroles.tooMany") });
                    return;
                }
                const current = gConfig.levelingRolesRoleMap[role.id];
                if (current !== undefined) {
                    await interaction.reply({ content: current === level ? t("commands.levelroles.alreadySame") : t("commands.levelroles.alreadyOther", current) });
                    return;
                }
                if (unassignable(role)) {
                    await interaction.reply({ content: t("commands.levelroles.unassignable") });
                    return;
                }
                if (!aboveRole(interaction.member, role)) {
                    await interaction.reply({ content: t("commands.levelroles.aboveYou") });
                    return;
                }
                if (!aboveRole(interaction.guild.clientMember, role)) {
                    await interaction.reply({ content: t("commands.levelroles.aboveMe") });
                    return;
                }
                await gConfig.addLevelingRole(role.id, level);
                await interaction.reply({
                    allowedMentions: { roles: false },
                    content: t("commands.levelroles.added", role.id, level),
                });
                return;
            }
            case "remove": {
                if (role === null) return;
                const current = gConfig.levelingRolesRoleMap[role.id];
                if (current === undefined) {
                    await interaction.reply({ content: gConfig.levelingRoles.length === 0 ? t("commands.levelroles.empty") : t("commands.levelroles.notAdded") });
                    return;
                }
                await gConfig.removeLevelingRole(role.id);
                await interaction.reply({ allowedMentions: { roles: false }, content: t("commands.levelroles.removed", role.id, current) });
                return;
            }
            case "list": {
                if (gConfig.levelingRoles.length === 0) {
                    await interaction.reply({ content: t("commands.levelroles.empty") });
                    return;
                }
                await interaction.reply(await getPage.call(this, interaction, gConfig, 1));
                return;
            }
        }
    });
