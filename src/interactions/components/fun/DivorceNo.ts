import { t } from "../../../i18n/index.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";

export default defineComponent({
    command: "divorce",
    action: "no",
    async handle(interaction) {
        await interaction.editParent(replaceContent({ content: t("commands.divorce.cancelled") }));
    },
});
