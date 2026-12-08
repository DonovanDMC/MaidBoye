import { ApplicationCommandOptionTypes, type PermissionName, Permissions } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { PermissionsByName } from "../../../util/Names.ts";

export default new Command(import.meta.url, "permissions")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user"))
    .setValidLocation(ValidLocation.GUILD)
    .setOptionsParser(interaction => ({
        member: interaction.data.options.getMember("user") ?? interaction.member,
    }))
    .setAck("ephemeral")
    .setExecutor(async function (interaction, { member }) {
        const lines = Object.entries(Permissions).map(([name, perm]) => `${member.permissions.has(perm) ? "+" : "-"} ${PermissionsByName[name as PermissionName]}`);
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle(t("commands.permissions.title", member.tag))
                .setDescription(["```diff", ...lines.filter(line => line.startsWith("+")), ...lines.filter(line => line.startsWith("-")), "```"].join("\n"))
                .toJSON(true),
        });
    });
