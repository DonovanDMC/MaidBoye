import { ApplicationCommandOptionTypes } from "oceanic.js";

import Command from "../../../util/cmd/Command.ts";
import { emojis } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { fluxpointGen } from "../../../util/req/Fluxpoint.ts";

function imageFor(percent: number): string {
    if (percent === 100) return "100-percent";
    if (percent >= 80) return "80-99-percent";
    if (percent >= 60) return "60-79-percent";
    if (percent >= 40) return "40-59-percent";
    if (percent >= 20) return "20-39-percent";
    if (percent >= 2) return "2-19-percent";
    return "1-percent";
}

export default new Command(import.meta.url, "ship")
    .setDescription("Ship two people")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "first").setDescription("The first user to ship (none for me)"))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "second").setDescription("The second user to ship (none for you)"))
    .setOptionsParser(interaction => ({ first: interaction.data.options.getUser("first"), second: interaction.data.options.getUser("second") }))
    .setExecutor(async function (interaction, options) {
        let first = options.first ?? this.user, second = options.second;
        if (second === undefined) {
            second = first;
            first = interaction.user;
        }
        const percent = Number((BigInt(first.id) + BigInt(second.id)) % 100n) + 1;
        const name = first.username.slice(0, Math.floor(Math.random() * 5) + 3) + second.username.slice(-(Math.floor(Math.random() * 5) + 3));
        const img = await fluxpointGen({ type: "bitmap", x: 0, y: 0, width: 768, height: 256, color: "0, 0, 0, 0" }, [
            { type: "url", url: first.avatarURL(), x: 0, y: 0, round: 0, width: 256, height: 256 },
            { type: "url", url: `https://assets.maid.gay/ship/${imageFor(percent)}.png`, x: 256, y: 0, round: 0, width: 256, height: 256 },
            { type: "url", url: second.avatarURL(), x: 512, y: 0, round: 0, width: 256, height: 256 },
        ]);
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle("Shipping")
                .setDescription(`Shipping <@${first.id}> and <@${second.id}>\n**${percent}%** - ${name}`)
                .setFooter(emojis.default.blueHeart)
                .setImage("attachment://ship.png")
                .toJSON(true),
            files: [{ contents: img, name: "ship.png" }],
        });
    });
