import { t } from "../../../i18n/index.ts";
import { bumpStat } from "../../../util/Achievements.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { isItem } from "../../../util/Items.ts";
import { useItem } from "../../../util/ItemUses.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { useText } from "../../applicationCommands/economy/item.ts";

export default defineComponent<ValidLocation.BOTH, { item: string }>({
    command: "item",
    action: "target",
    location: ValidLocation.BOTH,
    async handle(interaction, { item }) {
        const target = "values" in interaction.data ? interaction.data.values.getUsers()[0] : undefined;
        if (target === undefined || !isItem(item)) return;
        if (target.id === interaction.user.id) {
            await interaction.editParent(replaceContent({ content: t("commands.item.self") }));
            return;
        }
        if (target.bot) {
            await interaction.editParent(replaceContent({ content: t("commands.item.bot") }));
            return;
        }
        // they might have used or given it away since
        if (!await useItem(interaction.user.id, item, target.id)) {
            await interaction.editParent(replaceContent({ content: t("commands.item.gone") }));
            return;
        }
        await bumpStat(interaction.user.id, "used-on");
        await interaction.editParent(replaceContent({ content: useText(item, interaction.user.mention, target.mention), allowedMentions: { users: [target.id] } }));
    },
});
