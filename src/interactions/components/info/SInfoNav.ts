import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { getSection, type Section, Sections } from "../../applicationCommands/info/sinfo.ts";

export default defineComponent<ValidLocation.GUILD, { section: string }>({
    command: "sinfo",
    action: "nav",
    location: ValidLocation.GUILD,
    async handle(interaction, { section }) {
        const name = (section === "discovery" ? "discoverySplash" : section) as Section;
        await interaction.editParent(replaceContent(await getSection(this, interaction.guild, interaction.user.id, Sections.includes(name) ? name : "server")));
    },
});
