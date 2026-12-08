import { MessageFlags } from "oceanic.js";

import Config from "../../../config/Config.ts";
import { t } from "../../../i18n/index.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";

export default defineComponent({
    command: "eval",
    action: "trash",
    async handle(interaction) {
        if (!Config.developers.includes(interaction.user.id)) {
            await interaction.reply({ content: t("common.notAllowed"), flags: MessageFlags.EPHEMERAL });
            return;
        }
        await interaction.message.delete();
        await interaction.reply({ content: t("developer.deletedResponse"), flags: MessageFlags.EPHEMERAL });
    },
});
