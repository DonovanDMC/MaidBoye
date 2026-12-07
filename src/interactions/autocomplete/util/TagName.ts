import GuildConfig from "../../../db/Models/GuildConfig.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineAutocomplete } from "../../../util/interactions/Handlers.ts";

export default defineAutocomplete<ValidLocation.GUILD>({
    command: "tag",
    option: "name",
    location: ValidLocation.GUILD,
    async handle(interaction, focused) {
        const typed = String(focused.value).toLowerCase();
        const gConfig = await GuildConfig.get(interaction.guildID);
        await interaction.result(gConfig.tagNames.filter(name => name.toLowerCase().includes(typed)).slice(0, 25).map(name => ({ name, value: name })));
    },
});
