import { t } from "../../../i18n/index.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceText } from "../../../util/Messages.ts";

export default defineComponent({
    command: null,
    action: "cancel",
    async handle(interaction) {
        await interaction.editParent(replaceText(interaction.message, t("common.cancelled")));
    },
});
