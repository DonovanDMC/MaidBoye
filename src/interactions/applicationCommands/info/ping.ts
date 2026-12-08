import { t } from "../../../i18n/index.ts";
import Command, { inGuild } from "../../../util/cmd/Command.ts";
import { emojis, Icons } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { ms } from "../../../util/Time.ts";

export default new Command(import.meta.url, "ping")
    .setAck("ephemeral-user")
    .setCooldown(3e3)
    .setExecutor(async function (interaction) {
        const shard = inGuild(interaction) ? interaction.guild.shard : this.shards.first()!;
        await interaction.reply(replaceContent({
            embeds: makeEmbed(true, interaction.user)
                .setTitle(t("commands.ping.title"))
                .setDescription(t("commands.ping.body", emojis.default.paddle, String(shard.latency), ms(this.rest.handler.latencyRef.latency)))
                .setFooter(t("commands.ping.footer", shard.id), Icons.bot)
                .toJSON(true),
        }));
    });
