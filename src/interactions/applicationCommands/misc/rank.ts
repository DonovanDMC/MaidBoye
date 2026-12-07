import { ApplicationCommandOptionTypes } from "oceanic.js";

import UserConfig from "../../../db/Models/UserConfig.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { calcLevel, getUserRank } from "../../../util/Leveling.ts";
import { createRankCard } from "../../../util/RankCard.ts";

export default new Command(import.meta.url, "rank")
    .setDescription("Get a user's rank")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setDescription("The user to get the rank of"))
    .setOptionsParser(interaction => ({ user: interaction.data.options.getUser("user") ?? interaction.user }))
    .setValidLocation(ValidLocation.GUILD)
    .setExecutor(async function (interaction, { user }) {
        const [{ rank, total }, xp] = await Promise.all([getUserRank(user.id, interaction.guildID), UserConfig.getXP(user.id, interaction.guildID)]);
        const info = calcLevel(xp);
        const { level, leftover, needed } = info;
        const full = await this.rest.users.get(user.id).catch(() => user);
        const image = await createRankCard({ rank: rank === -1 ? null : rank, total, user: full, xp: info });
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle(`Rank Info For ${user.tag}`)
                .setDescription([
                    `Level: **${level}** (${leftover}/${leftover + needed})`,
                    `EXP: ${xp.toLocaleString()}`,
                    `Local Rank: ${rank === -1 ? "**None**" : `**${rank}**/**${total}**`}`,
                ].join("\n"))
                .setImage("attachment://rank.png")
                .toJSON(true),
            files: [{ name: "rank.png", contents: image }],
        });
    });
