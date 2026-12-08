import AutoPostingEntry from "../../../db/Models/AutoPostingEntry.ts";
import { t } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineAutocomplete } from "../../../util/interactions/Handlers.ts";

export default defineAutocomplete<ValidLocation.GUILD>({
    command: "autoposting",
    option: "entry",
    location: ValidLocation.GUILD,
    async handle(interaction, focused) {
        const [sub] = interaction.data.options.getSubCommand() ?? [];
        const filter = sub === "enable" ? "disabled" : (sub === "disable" ? "enabled" : undefined);
        const typed = String(focused.value).toLowerCase();
        const choices = (await AutoPostingEntry.getAll(interaction.guildID, filter))
            .map(entry => ({ name: t("commands.autoposting.choice", entry.typeName, entry.time, interaction.guild.channels.get(entry.channelID)?.name ?? entry.channelID), value: entry.id }))
            .filter(choice => choice.name.toLowerCase().includes(typed));
        // all goes first so it's never cut off
        if (filter !== undefined && choices.length > 1) choices.unshift({ name: t("commands.autoposting.all"), value: "all" });
        await interaction.result(choices.slice(0, 25));
    },
});
