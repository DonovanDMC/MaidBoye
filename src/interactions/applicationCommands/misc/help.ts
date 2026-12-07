import Command from "../../../util/cmd/Command.ts";
import { Links } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";

export default new Command(import.meta.url, "help")
    .setDescription("Get some help")
    .setAck("ephemeral")
    .setExecutor(async function (interaction) {
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle("Help")
                .setDescription(`Hi! This \`help\` command exists mostly as a formality, all usable commands are listed in Discord's application command window. If you need any more help than that, you can visit our [Discord](${Links.discord}) server.`)
                .toJSON(true),
        });
    });
