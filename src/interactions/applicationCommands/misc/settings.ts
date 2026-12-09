import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { canManage, configView, getConfigs } from "../../../util/ConfigMenu.ts";

export default new Command(import.meta.url, "settings")
    .setAck("ephemeral")
    .setValidLocation(ValidLocation.BOTH)
    .setExecutor(async function (interaction) {
        await interaction.reply(configView(interaction.user, await getConfigs(interaction), canManage(interaction)));
    });
