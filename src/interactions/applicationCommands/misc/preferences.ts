import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { commandOptions, handleCommand, Preferences } from "../../../util/ConfigMenu.ts";

export default new Command(import.meta.url, "preferences")
    .setDescription("Manage your user preferences.")
    .setOptionsGetter(() => commandOptions(Preferences))
    .setAck("ephemeral")
    .setValidLocation(ValidLocation.BOTH)
    .setUserLookup(true)
    .setExecutor(async function (interaction, _options, _gConfig, uConfig) {
        await handleCommand(Preferences, interaction, uConfig);
    });
