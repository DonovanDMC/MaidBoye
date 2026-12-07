import GuildConfig from "../../../db/Models/GuildConfig.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { checkModLog } from "../../../util/ModLog.ts";

export default defineComponent<ValidLocation.GUILD, { hook: string | null }>({
    command: "modlog",
    action: "reset",
    location: ValidLocation.GUILD,
    async handle(interaction, { hook }) {
        if (!interaction.member.permissions.has("MANAGE_GUILD")) {
            await interaction.editParent(replaceContent({ content: `H-hey! You don't have permission to use that <@${interaction.user.id}>...` }));
            return;
        }
        const gConfig = await GuildConfig.get(interaction.guildID);
        if (!await checkModLog(this, gConfig)) {
            await interaction.editParent(replaceContent({ content: "H-hey! The modlog isn't enabled.." }));
            return;
        }
        if (hook !== null && gConfig.modlog.webhook?.id !== hook) {
            await interaction.editParent(replaceContent({ content: "H-hey! Something about the modlog has changed, try again." }));
            return;
        }
        await gConfig.resetModLog();
        if (hook === null) {
            await interaction.editParent(replaceContent({ content: "The modlog has been reset." }));
            return;
        }
        const deleted = await this.rest.webhooks.delete(hook, `Modlog Reset: ${interaction.user.tag} (${interaction.user.id})`).then(() => true, () => false);
        await interaction.editParent(replaceContent({ content: deleted ? "The modlog has been reset, and the webhook has been deleted." : "The modlog has been reset. Deleting the webhook failed." }));
    },
});
