import { t } from "../../../i18n/index.ts";
import { deleteUserData } from "../../../util/DataDeletion.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";

export default defineComponent({
    command: "delete-data",
    action: "confirm",
    async handle(interaction) {
        await interaction.editParent(replaceContent({ content: t("commands.delete-data.deleting") }));
        await deleteUserData(interaction.user.id);
        await interaction.editOriginal(replaceContent({ content: t("commands.delete-data.done") }));
    },
});
