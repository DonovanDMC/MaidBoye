import { ApplicationCommandOptionTypes } from "oceanic.js";

import Command from "../../../util/cmd/Command.ts";
import { sendGenericImage } from "../../../util/Images.ts";

const Animals = ["birb", "bunny", "cat", "dikdik", "dog", "duck", "fox", "koala", "otter", "owl", "panda", "snek", "turtle", "wah", "wolf"] as const;
type Animal = typeof Animals[number];

const command = new Command(import.meta.url, "animal")
    .setOptionsParser(interaction => ({ type: interaction.data.options.getSubCommand<[Animal]>(true)[0] }))
    .setCooldown(1e4)
    .setAck("ephemeral-user")
    .setExecutor(async function (interaction, { type }) {
        await sendGenericImage(interaction, type);
    });
for (const animal of Animals) command.addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, animal));

export default command;
