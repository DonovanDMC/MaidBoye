import GuildConfig from "../../../db/Models/GuildConfig.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { PermissionsByName } from "../../../util/Names.ts";

export default defineComponent<ValidLocation.GUILD, { role: string }>({
    command: "selfroles",
    action: "confirm-remove",
    location: ValidLocation.GUILD,
    async handle(interaction, { role }) {
        if (!interaction.member.permissions.has("MANAGE_ROLES")) {
            await interaction.editParent(replaceContent({ content: `H-hey! You need the **${PermissionsByName.MANAGE_ROLES}** permission..` }));
            return;
        }
        await (await GuildConfig.get(interaction.guildID)).removeSelfrole(role);
        await interaction.editParent(replaceContent({ allowedMentions: { roles: false }, content: `Congrats, <@&${role}> is no longer self assignable` }));
    },
});
