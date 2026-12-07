import { freemem, totalmem, uptime } from "node:os";

import { ComponentBuilder } from "@oceanicjs/builders";
import { GATEWAY_VERSION, type MessageActionRow, REST_VERSION, VERSION } from "oceanic.js";

import Config from "../../../config/Config.ts";
import Command, { inGuild } from "../../../util/cmd/Command.ts";
import CommandHandler from "../../../util/cmd/CommandHandler.ts";
import { emojis, Links } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { formatBytes } from "../../../util/Strings.ts";
import { ms, secondsToHMS } from "../../../util/Time.ts";
import { cpuUsage } from "../../../util/Usage.ts";

const dot = emojis.default.dot;

export default new Command(import.meta.url, "info")
    .setDescription("Get some information about me..")
    .setAck("ephemeral-user")
    .setCooldown(3e3)
    .setExecutor(async function (interaction) {
        const memory = process.memoryUsage();
        const up = process.uptime();
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setDescription([
                    "**Stats/General**:",
                    `${dot} System Memory: **${formatBytes(totalmem() - freemem(), 2)}** / **${formatBytes(totalmem(), 2)}**`,
                    `${dot} Process Memory: **${formatBytes(memory.rss, 2)}** (heap **${formatBytes(memory.heapUsed, 2)}** / **${formatBytes(memory.heapTotal, 2)}**)`,
                    `${dot} CPU Usage: **${cpuUsage()}%**`,
                    `${dot} Uptime: ${ms(up * 1000, { seconds: true, ms: false })} (${secondsToHMS(up)})`,
                    `${dot} System Uptime: ${ms(uptime() * 1000, { seconds: true, ms: false })}`,
                    ...inGuild(interaction) ? [`${dot} Shard: **${interaction.guild.shard.id + 1}**/**${this.shards.size}**`] : [],
                    `${dot} Guilds: **${this.guilds.size}**`,
                    `${dot} Large Guilds: **${this.guilds.filter(guild => guild.large).length}**`,
                    `${dot} Channels: **${this.channelGuildMap.size}**`,
                    `${dot} Users: **${this.users.size}**`,
                    `${dot} Commands: **${CommandHandler.all.length}** (**${CommandHandler.categories.length}** categories)`,
                    "",
                    "**Developers**:",
                    `${dot} [Creator] [Donovan_DMC](${Links.dev})`,
                    "",
                    "**Other**:",
                    `${dot} Library: [Oceanic](https://github.com/OceanicJS/Oceanic/tree/${VERSION}) (**${VERSION}**)`,
                    `${dot} API Version: **v${REST_VERSION}**`,
                    `${dot} Gateway Version: **v${GATEWAY_VERSION}**`,
                    `${dot} Version: **${Config.version}** (\`${Config.gitCommit.slice(0, 7)}\`)`,
                    `${dot} Bun Version: **${Bun.version}**`,
                ].join("\n"))
                .toJSON(true),
            components: new ComponentBuilder<MessageActionRow>()
                .addURLButton({ url: Links.discord, label: "Support Server" })
                .addURLButton({ url: Links.web, label: "Website" })
                .addURLButton({ url: Links.privacyPolicy, label: "Privacy Policy" })
                .addURLButton({ url: Links.dev, label: "Developer" })
                .addURLButton({ url: Links.donation, label: "Donate" })
                .toJSON(),
        });
    });
