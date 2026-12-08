import UserConfig from "../../../db/Models/UserConfig.ts";
import { t } from "../../../i18n/index.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";

import type { ValidLocation } from "../../../util/cmd/Command.ts";

export default defineComponent<ValidLocation.BOTH, { dUser: string }>({
    command: "divorce",
    action: "yes",
    async handle(interaction, { dUser }) {
        const divorced = await UserConfig.divorce(interaction.user.id, dUser);
        await interaction.editParent(replaceContent({
            content: divorced ? t("commands.divorce.done", `<@${dUser}>`) : t("commands.divorce.failed"),
        }));
    },
});
