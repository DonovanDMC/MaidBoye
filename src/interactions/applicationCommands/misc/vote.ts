import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type InteractionContent, type MessageActionRow } from "oceanic.js";

import Config from "../../../config/Config.ts";
import Vote from "../../../db/Models/Vote.ts";
import { t } from "../../../i18n/index.ts";
import { UntrackedVoteLists, VoteLists, type BotList } from "../../../util/BotLists.ts";
import Command, { type CommandInteraction, type ComponentInteraction } from "../../../util/cmd/Command.ts";
import { emojis, Icons, Leaderboard } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { discordTime } from "../../../util/Moderation.ts";
import State from "../../../util/State.ts";

import type MaidBoye from "../../../Client.ts";

export type VotePeriod = "all" | "month";

const startOfMonth = (): Date => {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
};

export async function getVoteLeaderboard(this: MaidBoye, interaction: CommandInteraction | ComponentInteraction, period: VotePeriod, page: number): Promise<InteractionContent> {
    const { values, total } = await Vote.getLeaderboard(page, Leaderboard.perPage, period === "month" ? startOfMonth() : null);
    const pages = Math.ceil(total / Leaderboard.perPage);
    if (total === 0) return { content: period === "month" ? t("commands.vote.emptyMonth") : t("commands.vote.empty") };
    if (values.length === 0) return { content: t("common.onlyPages", pages) };
    const lines = await Promise.all(values.map(async (entry, i) => {
        const user = await this.getUser(entry.user);
        return t("commands.vote.line", ((page - 1) * Leaderboard.perPage) + i + 1, user?.tag ?? entry.user, entry.votes);
    }));
    const nav = (to: number): string => State.new(interaction.user.id, "vote", "nav").with("page", to).with("period", period).encode();
    return {
        embeds: makeEmbed(true, interaction.user)
            .setTitle(t("commands.vote.leaderboardTitle", period === "month"))
            .setDescription(lines.join("\n"))
            .setFooter(`${t("common.page", page, pages)}${period === "month" ? ` | ${t("commands.vote.monthFooter")}` : ""}`, Icons.bot)
            .toJSON(true),
        components: new ComponentBuilder<MessageActionRow>(2)
            .addInteractionButton({ customID: nav(page - 1), disabled: page <= 1, emoji: ComponentBuilder.emojiToPartial(emojis.default.back, "default"), label: t("common.buttons.previous"), style: ButtonColors.BLURPLE })
            .addInteractionButton({ customID: nav(page + 1), disabled: page >= pages, emoji: ComponentBuilder.emojiToPartial(emojis.default.next, "default"), label: t("common.buttons.next"), style: ButtonColors.BLURPLE })
            .addInteractionButton({ customID: State.exit(interaction.user.id), emoji: ComponentBuilder.emojiToPartial(emojis.default.x, "default"), label: t("common.buttons.exit"), style: ButtonColors.RED })
            .toJSON(),
    };
}

export default new Command(import.meta.url, "vote")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "links"))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "leaderboard")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "period")
            .addChoice(t("commands.vote.periods.all"), "all").addChoice(t("commands.vote.periods.month"), "month"))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.NUMBER, "page")))
    .setOptionsParser((interaction): { page: number; period: VotePeriod; sub: "links" | "leaderboard" } => ({
        sub: interaction.data.options.getSubCommand<["links" | "leaderboard"]>(true)[0],
        period: (interaction.data.options.getString("period") ?? "all"),
        page: Math.max(1, Math.floor(interaction.data.options.getNumber("page") ?? 1)),
    }))
    .setAck("ephemeral-user")
    .setCooldown(3e3)
    .setExecutor(async function (interaction, { sub, period, page }) {
        if (sub === "leaderboard") {
            await interaction.reply(await getVoteLeaderboard.call(this, interaction, period, page));
            return;
        }
        const [latest, total] = await Promise.all([Vote.getLatest(interaction.user.id), Vote.getCount(interaction.user.id)]);
        const lines: Array<string> = [];
        const components = new ComponentBuilder<MessageActionRow>(4);
        // the lists are under a developer's account, and some don't let them vote
        const own = (list: BotList): boolean => list.noSelfVote === true && Config.developers.includes(interaction.user.id);

        for (const list of VoteLists) {
            const { key, name: label, vote: url } = list;
            components.addURLButton({ url, label, disabled: own(list) });
            if (own(list)) {
                lines.push(t("commands.vote.listLine", label, t("commands.vote.noSelfVote")));
                continue;
            }
            const vote = latest[key];
            const ready = vote === undefined || vote.expiresAt.getTime() <= Date.now();
            lines.push(t("commands.vote.listLine", label, ready ? t("commands.vote.ready") : t("commands.vote.again", discordTime(vote.expiresAt, "R"))));
        }

        if (UntrackedVoteLists.length > 0) {
            lines.push("", t("commands.vote.untracked"));
        }

        for (const list of UntrackedVoteLists) {
            components.addURLButton({ url: list.vote, label: list.name, disabled: own(list) });
            lines.push(own(list) ? t("commands.vote.listLine", list.name, t("commands.vote.noSelfVote")) : `**${list.name}**`);
        }

        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle(t("commands.vote.title"))
                .setDescription([
                    t("commands.vote.intro"),
                    "",
                    ...lines,
                    "",
                    t("commands.vote.count", total),
                ].join("\n"))
                .toJSON(true),
            components: components.toJSON(),
        });
    });
