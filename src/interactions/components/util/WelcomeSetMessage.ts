import GuildConfig from "../../../db/Models/GuildConfig.ts";
import { t } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceText } from "../../../util/Messages.ts";
import { PermissionsByName } from "../../../util/Names.ts";
import { audit } from "../../../util/StaffAudit.ts";
import { clearPending, getPending } from "../../../util/WelcomeEditor.ts";

export default defineComponent<ValidLocation.GUILD, { uuid: string }>({
    command: "welcome",
    action: "set-message",
    location: ValidLocation.GUILD,
    async handle(interaction, { uuid }) {
        if (!interaction.member.permissions.has("MANAGE_GUILD")) {
            await interaction.editParent(replaceText(interaction.message, t("common.needPermission", PermissionsByName.MANAGE_GUILD)));
            return;
        }
        const pending = await getPending(interaction.guildID, uuid);
        if (pending === null) {
            await interaction.editParent(replaceText(interaction.message, t("commands.welcome.expired")));
            return;
        }
        await (await GuildConfig.get(interaction.guildID)).edit({ welcome_join_message: pending.join, welcome_leave_message: pending.leave });
        await clearPending(interaction.guildID, uuid);
        await audit(this, interaction, { type: "welcome-set" });
        await interaction.editParent(replaceText(interaction.message, t("commands.welcome.updated")));
    },
});
