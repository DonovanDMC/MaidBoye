import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type InteractionContent, type MessageActionRow } from "oceanic.js";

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
            .setTitle("Level Roles List")
            .setDescription(roles.slice((page - 1) * PER_PAGE, page * PER_PAGE).map(([role, level]) => `<@&${role}> - **level ${level}**`).join("\n") || "This server has no leveling roles.")
            .setFooter(`Page ${page}/${pages} | UwU`)
            .toJSON(true),
        components: new ComponentBuilder<MessageActionRow>()
            .addInteractionButton({ customID: nav(page - 1), disabled: page <= 1, emoji: ComponentBuilder.emojiToPartial(emojis.default.back, "default"), label: "Previous Page", style: ButtonColors.BLURPLE })
            .addInteractionButton({ customID: State.exit(interaction.user.id), emoji: ComponentBuilder.emojiToPartial(emojis.default.x, "default"), label: "Exit", style: ButtonColors.RED })
            .addInteractionButton({ customID: nav(page + 1), disabled: page >= pages, emoji: ComponentBuilder.emojiToPartial(emojis.default.next, "default"), label: "Next Page", style: ButtonColors.BLURPLE })
            .toJSON(),
    };
}

export default new Command(import.meta.url, "levelroles")
    .setDescription("Manage this servers level up roles")
    .setPermissions("user", "MANAGE_ROLES")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "add").setDescription("Add a leveling role")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.ROLE, "role").setDescription("The role users gain when the reach the specified level").setRequired())
        .addOption(new Command.Option(ApplicationCommandOptionTypes.INTEGER, "level").setDescription("The level at which users gain the specified role").setMinMax(1, 5000).setRequired()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "remove").setDescription("Remove a leveling role")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.ROLE, "role").setDescription("The role to remove").setRequired()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "list").setDescription("List the leveling roles"))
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
                    await interaction.reply({ content: "H-hey! This server already has the maximum amount of leveling roles.." });
                    return;
                }
                const current = gConfig.levelingRolesRoleMap[role.id];
                if (current !== undefined) {
                    await interaction.reply({ content: current === level ? "H-hey! That role has already been added for that level.." : `H-hey! That role has already been added to the level **${current}**..` });
                    return;
                }
                if (unassignable(role)) {
                    await interaction.reply({ content: "H-hey! That role can't be given to anyone.." });
                    return;
                }
                if (!aboveRole(interaction.member, role)) {
                    await interaction.reply({ content: "H-hey! You have to chose a role that's lower than your top role.." });
                    return;
                }
                if (!aboveRole(interaction.guild.clientMember, role)) {
                    await interaction.reply({ content: "H-hey! I have to chose a role that's lower than my top role.." });
                    return;
                }
                await gConfig.addLevelingRole(role.id, level);
                await interaction.reply({
                    allowedMentions: { roles: false },
                    content: `Members will now gain the role <@&${role.id}> when they reach the level **${level}**\n(if they are already at this level or higher, they will get it the next time they level up)`,
                });
                return;
            }
            case "remove": {
                if (role === null) return;
                const current = gConfig.levelingRolesRoleMap[role.id];
                if (current === undefined) {
                    await interaction.reply({ content: gConfig.levelingRoles.length === 0 ? "H-hey! This server has no leveling roles.." : "H-hey! That role hasn't been added to any level.." });
                    return;
                }
                await gConfig.removeLevelingRole(role.id);
                await interaction.reply({ allowedMentions: { roles: false }, content: `Removed <@&${role.id}> from the level **${current}**` });
                return;
            }
            case "list": {
                if (gConfig.levelingRoles.length === 0) {
                    await interaction.reply({ content: "H-hey! This server has no leveling roles.." });
                    return;
                }
                await interaction.reply(await getPage.call(this, interaction, gConfig, 1));
                return;
            }
        }
    });
