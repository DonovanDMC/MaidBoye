import GuildConfig from "../../../db/Models/GuildConfig.ts";
import { t } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { PermissionsByName } from "../../../util/Names.ts";
import { audit } from "../../../util/StaffAudit.ts";

export default defineComponent<ValidLocation.GUILD, { role: string }>({
    command: "selfroles",
    action: "confirm-remove",
    location: ValidLocation.GUILD,
    async handle(interaction, { role }) {
        if (!interaction.member.permissions.has("MANAGE_ROLES")) {
            await interaction.editParent(replaceContent({ content: t("common.needPermission", PermissionsByName.MANAGE_ROLES) }));
            return;
        }
        await (await GuildConfig.get(interaction.guildID)).removeSelfrole(role);
        await audit(this, interaction, { type: "selfrole-removed", role });
        await interaction.editParent(replaceContent({ allowedMentions: { roles: false }, content: t("commands.selfroles.nowRemoved", role) }));
    },
});
