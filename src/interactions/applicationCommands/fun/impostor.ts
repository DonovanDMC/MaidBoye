import { ApplicationCommandOptionTypes } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";

export default new Command(import.meta.url, "impostor")
    .setValidLocation(ValidLocation.GUILD)
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "text"))
    .setOptionsParser(interaction => ({ text: interaction.data.options.getString("text") ?? interaction.user.mention }))
    .setExecutor(async function (interaction, { text }) {
        await interaction.reply({
            content: [
                "。　　　　•　    　ﾟ　　。",
                " 　　.　　　.　　　  　　.　　　　　。　　   。　.",
                " 　.　　      。　        ඞ   。　    .    •",
                `    •                ${t("commands.impostor.result", text, Math.random() <= 0.5)}   。  .`,
                "　 　　。　　 　　　　ﾟ　　　.　    　　　.",
            ].join("\n"),
            allowedMentions: { users: false },
        });
    });
