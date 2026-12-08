import { t } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { inspectSection, type Section } from "../../applicationCommands/mod/inspect.ts";

export default defineComponent<ValidLocation.GUILD, { page?: number; section: Section; target: string }>({
    command: "inspect",
    action: "nav",
    location: ValidLocation.GUILD,
    async handle(interaction, { page, section, target }) {
        const user = await this.getUser(target);
        if (user === null) {
            await interaction.editParent(replaceContent({ content: t("commands.inspect.userNotFound") }));
            return;
        }
        await interaction.editParent(await inspectSection(this, interaction.member, user, section, page));
    },
});
