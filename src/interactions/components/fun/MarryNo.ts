import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";

export default defineComponent({
    command: "marry",
    action: "no",
    location: ValidLocation.GUILD,
    async handle(interaction) {
        await interaction.editParent(replaceContent({ content: "Better luck next time.." }));
    },
});
