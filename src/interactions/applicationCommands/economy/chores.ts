import Command from "../../../util/cmd/Command.ts";
import { getCurrency, runClaim } from "../../../util/Economy.ts";
import { isNSFW } from "../../../util/Images.ts";

export default new Command(import.meta.url, "chores")
    .setExecutor(async function (interaction) {
        await interaction.reply({ content: await runClaim(interaction.user.id, "chores", await getCurrency(interaction.guildID), isNSFW(interaction.channel)) });
    });
