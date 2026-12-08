import GuildConfig from "../../../db/Models/GuildConfig.ts";
import { t } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { checkModLog } from "../../../util/ModLog.ts";
import { audit } from "../../../util/StaffAudit.ts";

export default defineComponent<ValidLocation.GUILD, { hook: string | null }>({
    command: "modlog",
    action: "reset",
    location: ValidLocation.GUILD,
    async handle(interaction, { hook }) {
        if (!interaction.member.permissions.has("MANAGE_GUILD")) {
            await interaction.editParent(replaceContent({ content: t("commands.modlog.notYours", interaction.user.id) }));
            return;
        }
        const gConfig = await GuildConfig.get(interaction.guildID);
        if (!await checkModLog(this, gConfig)) {
            await interaction.editParent(replaceContent({ content: t("commands.modlog.notEnabled") }));
            return;
        }
        if (hook !== null && gConfig.modlog.webhook?.id !== hook) {
            await interaction.editParent(replaceContent({ content: t("webhooks.changed", "modlog") }));
            return;
        }
        await gConfig.resetModLog();
        await audit(this, interaction, { type: "modlog-reset" });
        if (hook === null) {
            await interaction.editParent(replaceContent({ content: t("webhooks.reset", "modlog", null) }));
            return;
        }
        const deleted = await this.rest.webhooks.delete(hook, `Modlog Reset: ${interaction.user.tag} (${interaction.user.id})`).then(() => true, () => false);
        await interaction.editParent(replaceContent({ content: t("webhooks.reset", "modlog", deleted) }));
    },
});
