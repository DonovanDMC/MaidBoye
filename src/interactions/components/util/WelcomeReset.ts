import GuildConfig from "../../../db/Models/GuildConfig.ts";
import Webhook from "../../../db/Models/Webhook.ts";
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
        const webhook = await checkWelcome(this, gConfig);
        if (webhook === null) {
            await interaction.editParent(replaceContent({ content: t("commands.welcome.notEnabled") }));
            return;
        }
        if (hook !== null && webhook.id !== hook) {
            await interaction.editParent(replaceContent({ content: t("webhooks.changed", t("commands.welcome.what")) }));
            return;
        }
        // they were asked if it should be deleted, which sticks if it's picked again later
        await Webhook.setKept(webhook.id, hook === null);
        const deleted = await gConfig.resetWelcome(this);
        await audit(this, interaction, { type: "welcome-reset" });
        await interaction.editParent(replaceContent({ content: t("webhooks.reset", t("commands.welcome.what"), hook === null ? null : deleted) }));
    },
});
