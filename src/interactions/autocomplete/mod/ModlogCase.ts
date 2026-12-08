import ModLog from "../../../db/Models/ModLog.ts";
import { t } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineAutocomplete } from "../../../util/interactions/Handlers.ts";

export default defineAutocomplete<ValidLocation.GUILD>({
    command: "modlog",
    option: "case",
    location: ValidLocation.GUILD,
    async handle(interaction, focused) {
        const typed = String(focused.value);
        const cases = (await ModLog.getCaseIDs(interaction.guildID, "DESC")).filter(id => String(id).startsWith(typed)).slice(0, 25);
        await interaction.result(cases.map(id => ({ name: t("commands.modlog.caseName", id), value: id })));
    },
});
