import GuildConfig from "../../../db/Models/GuildConfig.ts";
import { t } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { audit } from "../../../util/StaffAudit.ts";
import { cantAdd } from "../../applicationCommands/util/selfroles.ts";

export default defineComponent<ValidLocation.GUILD, { role: string }>({
    command: "selfroles",
    action: "confirm-add",
    location: ValidLocation.GUILD,
    async handle(interaction, { role }) {
        const problem = cantAdd(interaction.member, interaction.guild.roles.get(role));
        if (problem !== null) {
            await interaction.editParent(replaceContent({ content: problem }));
            return;
        }
        await (await GuildConfig.get(interaction.guildID)).addSelfrole(role);
        await audit(this, interaction, { type: "selfrole-added", role });
        await interaction.editParent(replaceContent({ allowedMentions: { roles: false }, content: t("commands.selfroles.nowAdded", role) }));
    },
});
