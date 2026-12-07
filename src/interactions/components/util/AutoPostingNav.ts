import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { getPage } from "../../applicationCommands/util/autoposting.ts";

export default defineComponent<ValidLocation.GUILD, { channel: string | null; dir: -1 | 1; page: number }>({
    command: "autoposting",
    action: "nav",
    location: ValidLocation.GUILD,
    async handle(interaction, { channel, dir, page }) {
        await interaction.editParent(await getPage(interaction, channel, page + dir));
    },
});
