import { deleteUserData } from "../../../util/DataDeletion.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";

export default defineComponent({
    command: "delete-data",
    action: "confirm",
    async handle(interaction) {
        await interaction.editParent(replaceContent({ content: "Deleting your data.." }));
        await deleteUserData(interaction.user.id);
        await interaction.editOriginal(replaceContent({ content: "Your data has been deleted." }));
    },
});
