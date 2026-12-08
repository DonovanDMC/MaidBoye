import { tPlain } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { cosmeticSlot, getOwnedCosmetics } from "../../../util/Cosmetics.ts";
import { defineAutocomplete } from "../../../util/interactions/Handlers.ts";
import { DEFAULT } from "../../applicationCommands/economy/equip.ts";

export default defineAutocomplete({
    command: "equip",
    option: "name",
    location: ValidLocation.BOTH,
    async handle(interaction, focused) {
        const typed = String(focused.value).toLowerCase();
        const slot = interaction.data.options.getSubCommand<["accent" | "background"]>(true)[0];
        const owned = (await getOwnedCosmetics(interaction.user.id)).filter(id => cosmeticSlot(id) === slot);
        await interaction.result([
            { name: tPlain(slot === "accent" ? "commands.equip.defaultAccent" : "commands.equip.defaultBackground"), value: DEFAULT },
            ...owned.map(id => ({ name: tPlain(`cosmetics.${id}`), value: id })),
        ]
            .filter(({ name }) => name.toLowerCase().includes(typed))
            .slice(0, 25));
    },
});
