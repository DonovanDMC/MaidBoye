import { AutoPostingCategories, AutoPostingTypes } from "../../../db/Models/AutoPostingEntry.ts";
import { t } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineAutocomplete } from "../../../util/interactions/Handlers.ts";
import { typeName } from "../../applicationCommands/util/autoposting.ts";

export default defineAutocomplete<ValidLocation.GUILD>({
    command: "autoposting",
    option: "type",
    location: ValidLocation.GUILD,
    async handle(interaction, focused) {
        const category = interaction.data.options.getString<keyof typeof AutoPostingCategories>("category");
        if (!category || !Object.hasOwn(AutoPostingCategories, category)) {
            await interaction.result([{ name: t("common.pickCategory"), value: AutoPostingTypes[AutoPostingTypes.RED_PANDA] }]);
            return;
        }
        const typed = String(focused.value).toLowerCase();
        await interaction.result(AutoPostingCategories[category].map(type => ({ name: typeName(type), value: AutoPostingTypes[type] })).filter(choice => choice.name.toLowerCase().includes(typed)).slice(0, 25));
    },
});
