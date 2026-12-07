import { ApplicationCommandOptionTypes, type PermissionName, Permissions } from "oceanic.js";

import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { PermissionsByName } from "../../../util/Names.ts";

export default new Command(import.meta.url, "permissions")
    .setDescription("List the permissions of a user")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setDescription("The user to list the permissions of"))
    .setValidLocation(ValidLocation.GUILD)
    .setOptionsParser(interaction => ({
        member: interaction.data.options.getMember("user") ?? interaction.member,
    }))
    .setAck("ephemeral")
    .setExecutor(async function (interaction, { member }) {
        const lines = Object.entries(Permissions).map(([name, perm]) => `${member.permissions.has(perm) ? "+" : "-"} ${PermissionsByName[name as PermissionName]}`);
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle(`Permissions for ${member.tag}`)
                .setDescription(["```diff", ...lines.filter(line => line.startsWith("+")), ...lines.filter(line => line.startsWith("-")), "```"].join("\n"))
                .toJSON(true),
        });
    });
