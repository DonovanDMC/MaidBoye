import Command, { inGuild } from "../../../util/cmd/Command.ts";
import { emojis, Icons } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { ms } from "../../../util/Time.ts";

export default new Command(import.meta.url, "ping")
    .setDescription("Check my latency")
    .setAck("ephemeral-user")
    .setCooldown(3e3)
    .setExecutor(async function (interaction) {
        const shard = inGuild(interaction) ? interaction.guild.shard : this.shards.first()!;
        await interaction.reply(replaceContent({
            embeds: makeEmbed(true, interaction.user)
                .setTitle("Pong!")
                .setDescription(`${emojis.default.paddle} Gateway: ${shard.latency} | REST: **${ms(this.rest.handler.latencyRef.latency)}**`)
                .setFooter(`UwU | Shard: ${shard.id}`, Icons.bot)
                .toJSON(true),
        }));
    });
