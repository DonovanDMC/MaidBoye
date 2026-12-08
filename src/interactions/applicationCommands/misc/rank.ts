import { ApplicationCommandOptionTypes } from "oceanic.js";

import UserConfig from "../../../db/Models/UserConfig.ts";
import { t } from "../../../i18n/index.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { cosmeticColors, getRankCardStyle } from "../../../util/Cosmetics.ts";
import { voterBadges } from "../../../util/Economy.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { calcLevel, getUserRank } from "../../../util/Leveling.ts";
import { createRankCard } from "../../../util/RankCard.ts";

export default new Command(import.meta.url, "rank")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user"))
    .setOptionsParser(interaction => ({ user: interaction.data.options.getUser("user") ?? interaction.user }))
    .setValidLocation(ValidLocation.GUILD)
    .setExecutor(async function (interaction, { user }) {
        const [{ rank, total }, xp] = await Promise.all([getUserRank(user.id, interaction.guildID), UserConfig.getXP(user.id, interaction.guildID)]);
        const info = calcLevel(xp);
        const { level, leftover, needed } = info;
        const full = await this.rest.users.get(user.id).catch(() => user);
        const [badges, style] = await Promise.all([voterBadges(user.id), getRankCardStyle(user.id)]);
        const image = await createRankCard({
            accent: style.accent === null ? null : cosmeticColors(style.accent),
            background: style.background === null ? null : cosmeticColors(style.background),
            extraBadges: badges.map(([emoji]) => emoji),
            rank: rank === -1 ? null : rank,
            total,
            user: full,
            xp: info,
        });
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle(t("commands.rank.title", user.tag))
                .setDescription(t("commands.rank.body", level, leftover, leftover + needed, xp, rank === -1 ? null : rank, total))
                .setImage("attachment://rank.png")
                .toJSON(true),
            files: [{ name: "rank.png", contents: image }],
        });
    });
