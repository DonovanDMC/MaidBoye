import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { commandOptions, handleCommand, Settings } from "../../../util/ConfigMenu.ts";

export default new Command(import.meta.url, "settings")
    .setDescription("Manage this server's settings.")
    .setOptionsGetter(() => commandOptions(Settings))
    .setPermissions("user", "MANAGE_GUILD")
    .setAck("ephemeral")
    .setValidLocation(ValidLocation.GUILD)
    .setGuildLookup(true)
    .setExecutor(async function (interaction, _options, gConfig) {
        await handleCommand(Settings, interaction, gConfig);
    });
