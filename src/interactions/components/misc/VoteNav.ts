import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { getVoteLeaderboard, type VotePeriod } from "../../applicationCommands/misc/vote.ts";

import type { ValidLocation } from "../../../util/cmd/Command.ts";

export default defineComponent<ValidLocation.BOTH, { page: number; period: VotePeriod }>({
    command: "vote",
    action: "nav",
    async handle(interaction, { page, period }) {
        await interaction.editParent(await getVoteLeaderboard.call(this, interaction, period, page));
    },
});
