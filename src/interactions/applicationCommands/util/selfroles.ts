import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type Member, type MessageActionRow, type Role } from "oceanic.js";

import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { AllPermissions, Colors, ModeratorPermissions } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { aboveRole, unassignable } from "../../../util/Moderation.ts";
import { PermissionsByName } from "../../../util/Names.ts";
import State from "../../../util/State.ts";

export function cantAdd(member: Member, role: Role | undefined): string | null {
    if (!member.permissions.has("MANAGE_ROLES")) return `H-hey! You need the **${PermissionsByName.MANAGE_ROLES}** permission..`;
    if (role === undefined) return "H-hey! I couldn't find the role you selected..";
    if (unassignable(role)) return "H-hey! That role can't be given to anyone..";
    if (!aboveRole(member.guild.clientMember, role)) return "H-hey! That role is higher than or as high as my highest role, please fix that before trying to make it self assignable..";
    if (!aboveRole(member, role)) return "H-hey! That role is higher than or as high as your highest role, you cannot make it assignable..";
    return null;
}

function confirmButtons(user: string, action: "confirm-add" | "confirm-remove", role: string): Array<MessageActionRow> {
    return new ComponentBuilder<MessageActionRow>()
        .addInteractionButton({ customID: State.new(user, "selfroles", action).with("role", role).encode(), label: "Continue", style: ButtonColors.GREEN })
        .addInteractionButton({ customID: State.cancel(user), label: "Cancel", style: ButtonColors.RED })
        .toJSON();
}

const roleOption = (description: string): InstanceType<typeof Command.Option> => new Command.Option(ApplicationCommandOptionTypes.STRING, "role").setDescription(description).setAutocomplete().setRequired();

export default new Command(import.meta.url, "selfroles")
    .setDescription("Add/remove & join/leave roles")
    .setPermissions("bot", "MANAGE_ROLES")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "list").setDescription("List this server's self assignable roles"))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "join").setDescription("Join a self assignable role").addOption(roleOption("The role to join")))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "leave").setDescription("Leave a self assignable role").addOption(roleOption("The role to leave")))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "add").setDescription("[Management] Make a role self assignable")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.ROLE, "role").setDescription("The role to make self assignable").setRequired()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "remove").setDescription("[Management] Remove a role from the self assignable list").addOption(roleOption("The role to remove from the list")))
    .setOptionsParser(interaction => ({
        sub: interaction.data.options.getSubCommand<["add" | "join" | "leave" | "list" | "remove"]>(true)[0],
        role: interaction.data.options.getRoleOption("role")?.value ?? interaction.data.options.getString("role") ?? "",
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setGuildLookup(true)
    .setExecutor(async function (interaction, { sub, role: id }, gConfig) {
        const role = interaction.guild.roles.get(id);
        const reason = `SelfRoles: ${interaction.user.tag} (${interaction.user.id})`;
        switch (sub) {
            case "list": {
                const roles = gConfig.selfroles.filter(r => interaction.guild.roles.has(r));
                if (roles.length === 0) {
                    await interaction.reply({ content: "H-hey! This server doesn't have any self assignable roles.." });
                    return;
                }
                await interaction.reply({ embeds: makeEmbed(true, interaction.user).setTitle("Self Roles List").setDescription(roles.map(r => `- <@&${r}>`).join("\n")).toJSON(true) });
                return;
            }
            case "join":
            case "leave": {
                if (!gConfig.selfroles.includes(id)) {
                    await interaction.reply({ content: "H-hey! That selection was invalid.." });
                    return;
                }
                if (role === undefined) {
                    await gConfig.removeSelfrole(id);
                    await interaction.reply({ content: "H-hey! I couldn't find the role you selected.." });
                    return;
                }
                const has = interaction.member.roles.includes(id);
                if (sub === "join" ? has : !has) {
                    await interaction.reply({ content: sub === "join" ? "H-hey! You already have that role.." : "H-hey! You don't have that role.." });
                    return;
                }
                if (!aboveRole(interaction.guild.clientMember, role)) {
                    await interaction.reply({ content: `H-hey! I can't ${sub === "join" ? "assign" : "remove"} that role as it's higher than or as high as my highest role.. Please contact a server administrator` });
                    return;
                }
                if (sub === "join") await interaction.member.addRole(id, reason);
                else await interaction.member.removeRole(id, reason);
                await interaction.reply({ allowedMentions: { roles: false }, content: sub === "join" ? `Congrats, you now have the <@&${id}> role` : `Congrats, you no longer have the <@&${id}> role` });
                return;
            }
            case "add": {
                const problem = cantAdd(interaction.member, role);
                if (problem !== null) {
                    await interaction.reply({ content: problem });
                    return;
                }
                if (gConfig.selfroles.includes(id)) {
                    await interaction.reply({ content: "H-hey! That role is already self assignable.." });
                    return;
                }
                const perms = AllPermissions.filter(perm => role!.permissions.has(perm));
                const modPerms = perms.filter(perm => ModeratorPermissions.includes(perm));
                await interaction.reply({
                    embeds: makeEmbed(true, interaction.user)
                        .setTitle(modPerms.length === 0 ? "Confirmation" : "Warning: Role Contains Moderator Permissions")
                        .setDescription(`Are you sure you want to make <@&${id}> self assignable?\nIt has **${perms.length}** ${perms.length === 1 ? "permission" : "total permissions"}, **${modPerms.length}** of which are moderator permissions.${modPerms.length === 0 ? "" : `\n\nModerator Permissions:\n${modPerms.map(p => `- **${PermissionsByName[p]}**`).join("\n")}`}`)
                        .setColor(modPerms.length === 0 ? Colors.orange : Colors.red)
                        .toJSON(true),
                    components: confirmButtons(interaction.user.id, "confirm-add", id),
                });
                return;
            }
            case "remove": {
                if (!interaction.member.permissions.has("MANAGE_ROLES")) {
                    await interaction.reply({ content: `H-hey! You need the **${PermissionsByName.MANAGE_ROLES}** permission..` });
                    return;
                }
                if (!gConfig.selfroles.includes(id)) {
                    await interaction.reply({ content: "H-hey! That role isn't self assignable.." });
                    return;
                }
                if (role === undefined) {
                    await gConfig.removeSelfrole(id);
                    await interaction.reply({ content: "H-hey! I couldn't find the role you selected, so it has automatically been removed.." });
                    return;
                }
                await interaction.reply({
                    embeds: makeEmbed(true, interaction.user).setTitle("Confirmation").setDescription(`Are you sure you want to make <@&${id}> no longer self assignable?`).setColor(Colors.orange).toJSON(true),
                    components: confirmButtons(interaction.user.id, "confirm-remove", id),
                });
                return;
            }
        }
    });
