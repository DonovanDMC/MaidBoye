import { LogCategories, LogEvents } from "../../../db/Models/LogEvent.ts";
import { t } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineAutocomplete } from "../../../util/interactions/Handlers.ts";
import { eventName } from "../../applicationCommands/util/logging.ts";

export default defineAutocomplete<ValidLocation.GUILD>({
    command: "logging",
    option: "event",
    location: ValidLocation.GUILD,
    async handle(interaction, focused) {
        const category = interaction.data.options.getString<keyof typeof LogCategories>("category");
        if (!category || !Object.hasOwn(LogCategories, category)) {
            await interaction.result([{ name: t("common.pickCategory"), value: "ALL" }]);
            return;
        }
        const typed = String(focused.value).toLowerCase();
        await interaction.result(LogCategories[category].map(event => ({ name: eventName(event), value: LogEvents[event] })).filter(choice => choice.name.toLowerCase().includes(typed)).slice(0, 25));
    },
});
