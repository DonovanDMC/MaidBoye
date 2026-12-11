import Config from "../../../config/Config.ts";
import { t } from "../../../i18n/index.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { Perks, setPremiumGuild, userPremium } from "../../../util/Premium.ts";

export default defineComponent({
    command: "premium",
    action: "server",
    location: ValidLocation.BOTH,
    async handle(interaction) {
        const picked = "values" in interaction.data ? interaction.data.values.getStrings()[0] : undefined;
        if (picked === undefined || Config.premium.userSKU === null) return;
        // it could've ended since the menu was sent
        if (userPremium(interaction.user.id) === undefined) {
            await interaction.editParent(replaceContent({ content: t("commands.premium.needPremium") }));
            return;
        }
        if (picked === "none") {
            await setPremiumGuild(interaction.user.id, null);
            await interaction.editParent(replaceContent({ content: t("commands.premium.removed") }));
            return;
        }
        const guild = this.guilds.get(picked);
        if (!guild?.members.has(interaction.user.id)) {
            await interaction.editParent(replaceContent({ content: t("commands.premium.notInServer") }));
            return;
        }
        const old = await setPremiumGuild(interaction.user.id, guild.id);
        await interaction.editParent(replaceContent({ content: old === guild.id ? t("commands.premium.alreadyThere", guild.name) : t("commands.premium.given", guild.name, Perks.guildXP) }));
    },
});
