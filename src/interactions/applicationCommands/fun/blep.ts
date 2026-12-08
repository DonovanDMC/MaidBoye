import { t } from "../../../i18n/index.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import Yiffy from "../../../util/req/Yiffy.ts";

export default new Command(import.meta.url, "blep")
    .setValidLocation(ValidLocation.GUILD)
    .setExecutor(async function (interaction) {
        const strings = t("commands.blep.strings", `<@${interaction.user.id}>`);
        const img = await Yiffy.images.animals.blep();
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user).setTitle(t("commands.blep.title")).setDescription(strings[Math.floor(Math.random() * strings.length)]!).setImage(img.url).toJSON(true),
        });
    });
