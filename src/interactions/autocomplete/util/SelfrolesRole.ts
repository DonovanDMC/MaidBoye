import GuildConfig from "../../../db/Models/GuildConfig.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineAutocomplete } from "../../../util/interactions/Handlers.ts";

export default defineAutocomplete<ValidLocation.GUILD>({
    command: "selfroles",
    option: "role",
    location: ValidLocation.GUILD,
    async handle(interaction, focused) {
        const [sub] = interaction.data.options.getSubCommand<["join" | "leave" | "remove"]>(true);
        if (sub === "remove" && !interaction.member.permissions.has("MANAGE_ROLES")) {
            await interaction.result([]);
            return;
        }
        const typed = String(focused.value).toLowerCase();
        const gConfig = await GuildConfig.get(interaction.guildID);
        const roles = gConfig.selfroles
            .map(id => interaction.guild.roles.get(id))
            .filter(role => role !== undefined)
            .filter(role => sub === "remove" || interaction.member.roles.includes(role.id) === (sub === "leave"))
            .filter(role => role.name.toLowerCase().includes(typed));
        await interaction.result(roles.slice(0, 25).map(role => ({ name: role.name, value: role.id })));
    },
});
