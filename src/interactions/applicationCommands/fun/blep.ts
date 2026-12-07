import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import Yiffy from "../../../util/req/Yiffy.ts";

export default new Command(import.meta.url, "blep")
    .setDescription("Stick your tongue out!")
    .setValidLocation(ValidLocation.GUILD)
    .setExecutor(async function (interaction) {
        const strings = [`<@${interaction.user.id}> did a little blep!`, `<@${interaction.user.id}> stuck their tongue out cutely!`];
        const img = await Yiffy.images.animals.blep();
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user).setTitle("Blep!").setDescription(strings[Math.floor(Math.random() * strings.length)]!).setImage(img.url).toJSON(true),
        });
    });
