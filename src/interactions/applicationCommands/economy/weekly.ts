import Command from "../../../util/cmd/Command.ts";
import { getCurrency, runClaim } from "../../../util/Economy.ts";

export default new Command(import.meta.url, "weekly")
    .setExecutor(async function (interaction) {
        await interaction.reply({ content: await runClaim(interaction.user.id, "weekly", await getCurrency(interaction.guildID)) });
    });
