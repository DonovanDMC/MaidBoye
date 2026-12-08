import { ComponentTypes, TextInputStyles } from "oceanic.js";

import GuildConfig from "../../../db/Models/GuildConfig.ts";
import { t } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import State from "../../../util/State.ts";
import { MAX_WELCOME } from "../../../util/Welcome.ts";
import { getPending } from "../../../util/WelcomeEditor.ts";

export default defineComponent<ValidLocation.GUILD, { uuid?: string | null }>({
    command: "welcome",
    action: "edit-message",
    location: ValidLocation.GUILD,
    async handle(interaction, { uuid }) {
        const gConfig = await GuildConfig.get(interaction.guildID);
        const pending = uuid ? await getPending(interaction.guildID, uuid) : null;
        await interaction.createModal({
            customID: State.new(interaction.user.id, "welcome", "message").with("uuid", uuid ?? null).encode(),
            title: t("commands.welcome.modalTitle"),
            components: ([["joinMessage", t("commands.welcome.joinLabel"), pending?.join ?? gConfig.welcome.joinMessage], ["leaveMessage", t("commands.welcome.leaveLabel"), pending?.leave ?? gConfig.welcome.leaveMessage]] as const).map(([customID, label, value]) => ({
                type: ComponentTypes.LABEL,
                label,
                component: { type: ComponentTypes.TEXT_INPUT, customID, maxLength: MAX_WELCOME, minLength: 2, required: true, style: TextInputStyles.PARAGRAPH, value },
            })),
        });
    },
});
