import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { getPage } from "../../applicationCommands/mod/audit.ts";

export default defineComponent<ValidLocation.GUILD, { dir: -1 | 1; page: number; target: string | null }>({
    command: "audit",
    action: "nav",
    location: ValidLocation.GUILD,
    async handle(interaction, { target, dir, page }) {
        await interaction.editParent(await getPage(interaction, target, page + dir));
    },
});
