import GuildConfig from "../../../db/Models/GuildConfig.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { checkWelcome } from "../../../util/Welcome.ts";

export default defineComponent<ValidLocation.GUILD, { hook: string | null }>({
    command: "welcome",
    action: "reset",
    location: ValidLocation.GUILD,
    async handle(interaction, { hook }) {
        if (!interaction.member.permissions.has("MANAGE_GUILD")) {
            await interaction.editParent(replaceContent({ content: `H-hey! You don't have permission to use that <@${interaction.user.id}>...` }));
            return;
        }
        const gConfig = await GuildConfig.get(interaction.guildID);
        if (!await checkWelcome(this, gConfig)) {
            await interaction.editParent(replaceContent({ content: "H-hey! The welcome message isn't enabled.." }));
            return;
        }
        if (hook !== null && gConfig.welcome.webhook?.id !== hook) {
            await interaction.editParent(replaceContent({ content: "H-hey! Something about the welcome message has changed, try again." }));
            return;
        }
        await gConfig.resetWelcome();
        if (hook === null) {
            await interaction.editParent(replaceContent({ content: "The welcome message has been reset." }));
            return;
        }
        const deleted = await this.rest.webhooks.delete(hook, `Welcome Reset: ${interaction.user.tag} (${interaction.user.id})`).then(() => true, () => false);
        await interaction.editParent(replaceContent({ content: deleted ? "The welcome message has been reset, and the webhook has been deleted." : "The welcome message has been reset. Deleting the webhook failed." }));
    },
});
