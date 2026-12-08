import LogEvent from "../../../db/Models/LogEvent.ts";
import { t } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineAutocomplete } from "../../../util/interactions/Handlers.ts";
import { eventName } from "../../applicationCommands/util/logging.ts";

export default defineAutocomplete<ValidLocation.GUILD>({
    command: "logging",
    option: "entry",
    location: ValidLocation.GUILD,
    async handle(interaction, focused) {
        const typed = String(focused.value).toLowerCase();
        const choices = (await LogEvent.getAll(interaction.guildID)).map(entry => ({ name: t("commands.logging.choice", eventName(entry.event), interaction.guild.channels.get(entry.channelID)?.name ?? entry.channelID), value: entry.id }));
        await interaction.result(choices.filter(choice => choice.name.toLowerCase().includes(typed)).slice(0, 25));
    },
});
