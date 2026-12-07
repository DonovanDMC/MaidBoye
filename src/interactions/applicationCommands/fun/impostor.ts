import { ApplicationCommandOptionTypes } from "oceanic.js";

import Command, { ValidLocation } from "../../../util/cmd/Command.ts";

export default new Command(import.meta.url, "impostor")
    .setDescription("amogus")
    .setValidLocation(ValidLocation.GUILD)
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "text").setDescription("The sus"))
    .setOptionsParser(interaction => ({ text: interaction.data.options.getString("text") ?? interaction.user.mention }))
    .setExecutor(async function (interaction, { text }) {
        await interaction.reply({
            content: [
                "。　　　　•　    　ﾟ　　。",
                " 　　.　　　.　　　  　　.　　　　　。　　   。　.",
                " 　.　　      。　        ඞ   。　    .    •",
                `    •                ${text} was ${Math.random() > 0.5 ? "not The" : "An"} Impostor.   。  .`,
                "　 　　。　　 　　　　ﾟ　　　.　    　　　.",
            ].join("\n"),
            allowedMentions: { users: false },
        });
    });
