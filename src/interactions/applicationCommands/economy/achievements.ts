import { ApplicationCommandOptionTypes } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import { AchievementCategories, type AchievementID, AchievementIDs, achievementName, Achievements, getProgress, getUnlocked, isNSFWAchievement } from "../../../util/Achievements.ts";
import Command from "../../../util/cmd/Command.ts";
import { emojis, Icons } from "../../../util/Constants.ts";
import { type Currency, formatPrice, getCurrency } from "../../../util/Economy.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { isNSFW } from "../../../util/Images.ts";

export function achievementsPage(progress: Record<AchievementID, number>, unlocked: Map<AchievementID, Date>, currency: Currency, nsfw: boolean): { description: string; footer: string } {
    const sections = AchievementCategories.filter(category => nsfw || category !== "lewd").map((category) => {
        const lines = AchievementIDs.filter(id => Achievements[id].category === category).map((id) => {
            const { goal, reward } = Achievements[id], done = unlocked.has(id);
            // a count only means something for the ones that take more than one
            const count = done || goal === 1 ? null : `${Math.min(progress[id], goal).toLocaleString()}/${goal.toLocaleString()}`;
            return t("commands.achievements.line", done ? emojis.default.trophy : emojis.default.lock, achievementName(id), t(`achievements.list.${id}.description`), formatPrice(reward, currency), count);
        });
        return `### ${t(`achievements.categories.${category}`)}\n${lines.join("\n")}`;
    });
    const shown = AchievementIDs.filter(id => nsfw || !isNSFWAchievement(id));
    return {
        description: [...sections, ...(nsfw ? [] : [t("commands.achievements.hidden")])].join("\n"),
        footer: t("commands.achievements.footer", shown.filter(id => unlocked.has(id)).length, shown.length),
    };
}

export default new Command(import.meta.url, "achievements")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user"))
    .setOptionsParser(interaction => ({ user: interaction.data.options.getUser("user") ?? interaction.user }))
    .setExecutor(async function (interaction, { user }) {
        const [progress, unlocked, currency] = await Promise.all([getProgress(user.id), getUnlocked(user.id), getCurrency(interaction.guildID)]);
        const { description, footer } = achievementsPage(progress, unlocked, currency, isNSFW(interaction.channel));
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle(t("commands.achievements.title", user.tag))
                .setDescription(description)
                .setFooter(footer, Icons.bot)
                .toJSON(true),
        });
    });
