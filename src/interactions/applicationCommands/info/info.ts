import { freemem, totalmem, uptime } from "node:os";

import { ComponentBuilder } from "@oceanicjs/builders";
import { GATEWAY_VERSION, type MessageActionRow, REST_VERSION, VERSION } from "oceanic.js";

import Config from "../../../config/Config.ts";
import { t } from "../../../i18n/index.ts";
import Command, { inGuild } from "../../../util/cmd/Command.ts";
import CommandHandler from "../../../util/cmd/CommandHandler.ts";
import { emojis, Links } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { formatBytes } from "../../../util/Strings.ts";
import { ms, secondsToHMS } from "../../../util/Time.ts";
import { cpuUsage } from "../../../util/Usage.ts";

const dot = emojis.default.dot;

export default new Command(import.meta.url, "info")
    .setAck("ephemeral-user")
    .setCooldown(3e3)
    .setExecutor(async function (interaction) {
        const memory = process.memoryUsage();
        const up = process.uptime();
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setDescription([
                    `**${t("commands.info.headings.stats")}**:`,
                    `${dot} ${t("commands.info.labels.systemMemory")}: **${formatBytes(totalmem() - freemem(), 2)}** / **${formatBytes(totalmem(), 2)}**`,
                    `${dot} ${t("commands.info.labels.processMemory")}: **${formatBytes(memory.rss, 2)}** (${t("commands.info.labels.heap")} **${formatBytes(memory.heapUsed, 2)}** / **${formatBytes(memory.heapTotal, 2)}**)`,
                    `${dot} ${t("commands.info.labels.cpu")}: **${cpuUsage()}%**`,
                    `${dot} ${t("commands.info.labels.uptime")}: ${ms(up * 1000, { seconds: true, ms: false })} (${secondsToHMS(up)})`,
                    `${dot} ${t("commands.info.labels.systemUptime")}: ${ms(uptime() * 1000, { seconds: true, ms: false })}`,
                    ...inGuild(interaction) ? [`${dot} ${t("commands.info.labels.shard")}: **${interaction.guild.shard.id + 1}**/**${this.shards.size}**`] : [],
                    `${dot} ${t("commands.info.labels.guilds")}: **${this.guilds.size}**`,
                    `${dot} ${t("commands.info.labels.largeGuilds")}: **${this.guilds.filter(guild => guild.large).length}**`,
                    `${dot} ${t("commands.info.labels.channels")}: **${this.channelGuildMap.size}**`,
                    `${dot} ${t("commands.info.labels.users")}: **${this.users.size}**`,
                    `${dot} ${t("commands.info.labels.commands")}: **${CommandHandler.all.length}** (${t("commands.info.labels.categories", CommandHandler.categories.length)})`,
                    "",
                    `**${t("commands.info.headings.developers")}**:`,
                    `${dot} [${t("commands.info.labels.creator")}] [Donovan_DMC](${Links.dev})`,
                    "",
                    `**${t("commands.info.headings.other")}**:`,
                    `${dot} ${t("commands.info.labels.library")}: [Oceanic](https://github.com/OceanicJS/Oceanic/tree/${VERSION}) (**${VERSION}**)`,
                    `${dot} ${t("commands.info.labels.apiVersion")}: **v${REST_VERSION}**`,
                    `${dot} ${t("commands.info.labels.gatewayVersion")}: **v${GATEWAY_VERSION}**`,
                    `${dot} ${t("commands.info.labels.version")}: **${Config.version}** (\`${Config.gitCommit.slice(0, 7)}\`)`,
                    `${dot} ${t("commands.info.labels.bunVersion")}: **${Bun.version}**`,
                ].join("\n"))
                .toJSON(true),
            components: new ComponentBuilder<MessageActionRow>()
                .addURLButton({ url: Links.discord, label: t("commands.info.buttons.support") })
                .addURLButton({ url: Links.web, label: t("commands.info.buttons.website") })
                .addURLButton({ url: Links.privacyPolicy, label: t("commands.info.buttons.privacy") })
                .addURLButton({ url: Links.dev, label: t("commands.info.buttons.developer") })
                .addURLButton({ url: Links.donation, label: t("commands.info.buttons.donate") })
                .toJSON(),
        });
    });
