import GuildConfig from "../../../db/Models/GuildConfig.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { getPage } from "../../applicationCommands/util/levelroles.ts";

export default defineComponent<ValidLocation.GUILD, { page: number }>({
    command: "levelroles",
    action: "nav",
    location: ValidLocation.GUILD,
    async handle(interaction, { page }) {
        await interaction.editParent(await getPage.call(this, interaction, await GuildConfig.get(interaction.guildID), page));
    },
});
