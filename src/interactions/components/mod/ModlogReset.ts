import GuildConfig from "../../../db/Models/GuildConfig.ts";
import Webhook from "../../../db/Models/Webhook.ts";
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
        const webhook = await checkModLog(this, gConfig);
        if (webhook === null) {
            await interaction.editParent(replaceContent({ content: t("commands.modlog.notEnabled") }));
            return;
        }
        if (hook !== null && webhook.id !== hook) {
            await interaction.editParent(replaceContent({ content: t("webhooks.changed", "modlog") }));
            return;
        }
        // they were asked if it should be deleted, which sticks if it's picked again later
        await Webhook.setKept(webhook.id, hook === null);
        const deleted = await gConfig.resetModLog(this);
        await audit(this, interaction, { type: "modlog-reset" });
        await interaction.editParent(replaceContent({ content: t("webhooks.reset", "modlog", hook === null ? null : deleted) }));
    },
});
