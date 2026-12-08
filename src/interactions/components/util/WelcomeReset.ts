import GuildConfig from "../../../db/Models/GuildConfig.ts";
import { t } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { audit } from "../../../util/StaffAudit.ts";
import { checkWelcome } from "../../../util/Welcome.ts";

export default defineComponent<ValidLocation.GUILD, { hook: string | null }>({
    command: "welcome",
    action: "reset",
    location: ValidLocation.GUILD,
    async handle(interaction, { hook }) {
        if (!interaction.member.permissions.has("MANAGE_GUILD")) {
            await interaction.editParent(replaceContent({ content: t("commands.modlog.notYours", interaction.user.id) }));
            return;
        }
        const gConfig = await GuildConfig.get(interaction.guildID);
        if (!await checkWelcome(this, gConfig)) {
            await interaction.editParent(replaceContent({ content: t("commands.welcome.notEnabled") }));
            return;
        }
        if (hook !== null && gConfig.welcome.webhook?.id !== hook) {
            await interaction.editParent(replaceContent({ content: t("webhooks.changed", t("commands.welcome.what")) }));
            return;
        }
        await gConfig.resetWelcome();
        await audit(this, interaction, { type: "welcome-reset" });
        if (hook === null) {
            await interaction.editParent(replaceContent({ content: t("webhooks.reset", t("commands.welcome.what"), null) }));
            return;
        }
        const deleted = await this.rest.webhooks.delete(hook, `Welcome Reset: ${interaction.user.tag} (${interaction.user.id})`).then(() => true, () => false);
        await interaction.editParent(replaceContent({ content: t("webhooks.reset", t("commands.welcome.what"), deleted) }));
    },
});
