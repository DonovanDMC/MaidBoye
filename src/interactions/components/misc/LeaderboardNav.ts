import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { getPage, type LeaderboardType } from "../../applicationCommands/misc/leaderboard.ts";

export default defineComponent<ValidLocation.GUILD, { page: number; type: LeaderboardType }>({
    command: "leaderboard",
    action: "nav",
    location: ValidLocation.GUILD,
    async handle(interaction, { page, type }) {
        await interaction.editParent(await getPage.call(this, interaction, type, page));
    },
});
