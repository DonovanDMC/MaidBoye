import { t } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceText } from "../../../util/Messages.ts";
import { clearPending } from "../../../util/WelcomeEditor.ts";

export default defineComponent<ValidLocation.GUILD, { uuid?: string | null }>({
    command: "welcome",
    action: "cancel",
    location: ValidLocation.GUILD,
    async handle(interaction, { uuid }) {
        if (uuid) await clearPending(interaction.guildID, uuid);
        await interaction.editParent(replaceText(interaction.message, t("common.cancelled")));
    },
});
