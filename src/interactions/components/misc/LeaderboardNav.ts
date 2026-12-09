import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { getPage, leaderboardType } from "../../applicationCommands/misc/leaderboard.ts";

export default defineComponent<ValidLocation.GUILD, { page: number; type: string }>({
    command: "leaderboard",
    action: "nav",
    location: ValidLocation.GUILD,
    async handle(interaction, { page, type }) {
        await interaction.editParent(await getPage.call(this, interaction, leaderboardType(type), page));
    },
});
