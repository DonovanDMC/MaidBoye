import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type Member, type MessageActionRow, type Role } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { AllPermissions, Colors, ModeratorPermissions } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { aboveRole, unassignable } from "../../../util/Moderation.ts";
import { PermissionsByName } from "../../../util/Names.ts";
import State from "../../../util/State.ts";

export function cantAdd(member: Member, role: Role | undefined): string | null {
    if (!member.permissions.has("MANAGE_ROLES")) return t("commands.selfroles.needPermission", PermissionsByName.MANAGE_ROLES);
    if (role === undefined) return t("commands.selfroles.notFound");
    if (unassignable(role)) return t("commands.selfroles.unassignable");
    if (!aboveRole(member.guild.clientMember, role)) return t("commands.selfroles.aboveMe");
    if (!aboveRole(member, role)) return t("commands.selfroles.aboveYou");
    return null;
}

function confirmButtons(user: string, action: "confirm-add" | "confirm-remove", role: string): Array<MessageActionRow> {
    return new ComponentBuilder<MessageActionRow>()
        .addInteractionButton({ customID: State.new(user, "selfroles", action).with("role", role).encode(), label: t("common.buttons.continue"), style: ButtonColors.GREEN })
        .addInteractionButton({ customID: State.cancel(user), label: t("common.buttons.cancel"), style: ButtonColors.RED })
        .toJSON();
}

const roleOption = (): InstanceType<typeof Command.Option> => new Command.Option(ApplicationCommandOptionTypes.STRING, "role").setAutocomplete().setRequired();

export default new Command(import.meta.url, "selfroles")
    .setPermissions("bot", "MANAGE_ROLES")
    // only staff can change the list, anyone can join
    .setAudit(["add", "remove"])
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "list"))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "join").addOption(roleOption()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "leave").addOption(roleOption()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "add")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.ROLE, "role").setRequired()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "remove").addOption(roleOption()))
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
                    await interaction.reply({ content: t("commands.selfroles.empty") });
                    return;
                }
                await interaction.reply({ embeds: makeEmbed(true, interaction.user).setTitle(t("commands.selfroles.listTitle")).setDescription(roles.map(r => `- <@&${r}>`).join("\n")).toJSON(true) });
                return;
            }
            case "join":
            case "leave": {
                if (!gConfig.selfroles.includes(id)) {
                    await interaction.reply({ content: t("commands.selfroles.invalid") });
                    return;
                }
                if (role === undefined) {
                    await gConfig.removeSelfrole(id);
                    await interaction.reply({ content: t("commands.selfroles.notFound") });
                    return;
                }
                const has = interaction.member.roles.includes(id);
                if (sub === "join" ? has : !has) {
                    await interaction.reply({ content: sub === "join" ? t("commands.selfroles.alreadyHave") : t("commands.selfroles.dontHave") });
                    return;
                }
                if (!aboveRole(interaction.guild.clientMember, role)) {
                    await interaction.reply({ content: t("commands.selfroles.cantManage", sub === "join") });
                    return;
                }
                if (sub === "join") await interaction.member.addRole(id, reason);
                else await interaction.member.removeRole(id, reason);
                await interaction.reply({ allowedMentions: { roles: false }, content: sub === "join" ? t("commands.selfroles.joined", id) : t("commands.selfroles.left", id) });
                return;
            }
            case "add": {
                const problem = cantAdd(interaction.member, role);
                if (problem !== null) {
                    await interaction.reply({ content: problem });
                    return;
                }
                if (gConfig.selfroles.includes(id)) {
                    await interaction.reply({ content: t("commands.selfroles.alreadyAdded") });
                    return;
                }
                const perms = AllPermissions.filter(perm => role!.permissions.has(perm));
                const modPerms = perms.filter(perm => ModeratorPermissions.includes(perm));
                await interaction.reply({
                    embeds: makeEmbed(true, interaction.user)
                        .setTitle(modPerms.length === 0 ? t("commands.selfroles.confirmTitle") : t("commands.selfroles.modWarningTitle"))
                        .setDescription(t("commands.selfroles.confirmAdd", id, perms.length, modPerms.length, modPerms.length === 0 ? null : modPerms.map(p => `- **${PermissionsByName[p]}**`).join("\n")))
                        .setColor(modPerms.length === 0 ? Colors.orange : Colors.red)
                        .toJSON(true),
                    components: confirmButtons(interaction.user.id, "confirm-add", id),
                });
                return;
            }
            case "remove": {
                if (!interaction.member.permissions.has("MANAGE_ROLES")) {
                    await interaction.reply({ content: t("commands.selfroles.needPermission", PermissionsByName.MANAGE_ROLES) });
                    return;
                }
                if (!gConfig.selfroles.includes(id)) {
                    await interaction.reply({ content: t("commands.selfroles.notAdded") });
                    return;
                }
                if (role === undefined) {
                    await gConfig.removeSelfrole(id);
                    await interaction.reply({ content: t("commands.selfroles.removedMissing") });
                    return;
                }
                await interaction.reply({
                    embeds: makeEmbed(true, interaction.user).setTitle(t("commands.selfroles.confirmTitle")).setDescription(t("commands.selfroles.confirmRemove", id)).setColor(Colors.orange).toJSON(true),
                    components: confirmButtons(interaction.user.id, "confirm-remove", id),
                });
                return;
            }
        }
    });
