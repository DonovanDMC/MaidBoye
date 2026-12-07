import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type InteractionContent, type MessageActionRow } from "oceanic.js";

import Vote, { type VoteList } from "../../../db/Models/Vote.ts";
import Command, { type CommandInteraction, type ComponentInteraction } from "../../../util/cmd/Command.ts";
import { emojis, Icons, Leaderboard } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { discordTime } from "../../../util/Moderation.ts";
import State from "../../../util/State.ts";
import { VoteLists } from "../../../util/Votes.ts";

import type MaidBoye from "../../../Client.ts";

export type VotePeriod = "all" | "month";

const startOfMonth = (): Date => {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
};

export async function getVoteLeaderboard(this: MaidBoye, interaction: CommandInteraction | ComponentInteraction, period: VotePeriod, page: number): Promise<InteractionContent> {
    const { values, total } = await Vote.getLeaderboard(page, Leaderboard.perPage, period === "month" ? startOfMonth() : null);
    const pages = Math.ceil(total / Leaderboard.perPage);
    if (total === 0) return { content: period === "month" ? "Nobody has voted for me this month yet.." : "Nobody has voted for me yet.." };
    if (values.length === 0) return { content: `H-hey! There's only **${pages}** page${pages === 1 ? "" : "s"}..` };
    const lines = await Promise.all(values.map(async (entry, i) => {
        const user = await this.getUser(entry.user);
        return `${((page - 1) * Leaderboard.perPage) + i + 1}.) **${user?.tag ?? entry.user}** - **${entry.votes.toLocaleString()}** vote${entry.votes === 1 ? "" : "s"}`;
    }));
    const nav = (to: number): string => State.new(interaction.user.id, "vote", "nav").with("page", to).with("period", period).encode();
    return {
        embeds: makeEmbed(true, interaction.user)
            .setTitle(period === "month" ? "Top Voters This Month" : "Top Voters")
            .setDescription(lines.join("\n"))
            .setFooter(`Page ${page} of ${pages.toLocaleString()}${period === "month" ? " | Months are in UTC" : ""}`, Icons.bot)
            .toJSON(true),
        components: new ComponentBuilder<MessageActionRow>(2)
            .addInteractionButton({ customID: nav(page - 1), disabled: page <= 1, emoji: ComponentBuilder.emojiToPartial(emojis.default.back, "default"), label: "Previous Page", style: ButtonColors.BLURPLE })
            .addInteractionButton({ customID: nav(page + 1), disabled: page >= pages, emoji: ComponentBuilder.emojiToPartial(emojis.default.next, "default"), label: "Next Page", style: ButtonColors.BLURPLE })
            .addInteractionButton({ customID: State.exit(interaction.user.id), emoji: ComponentBuilder.emojiToPartial(emojis.default.x, "default"), label: "Exit", style: ButtonColors.RED })
            .toJSON(),
    };
}

export default new Command(import.meta.url, "vote")
    .setDescription("Vote for me, and see who votes the most")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "links").setDescription("Where to vote for me, and when you can again"))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "leaderboard").setDescription("The people who've voted for me the most")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "period").setDescription("Which votes to count (default: all time)")
            .addChoice("All Time", "all").addChoice("This Month", "month"))
        .addOption(new Command.Option(ApplicationCommandOptionTypes.NUMBER, "page").setDescription("The page of the leaderboard to view")))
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
        const lines = (Object.keys(VoteLists) as Array<VoteList>).map((list) => {
            const vote = latest[list];
            const ready = vote === undefined || vote.expiresAt.getTime() <= Date.now();
            return `**${VoteLists[list].name}**: ${ready ? "you can vote now!" : `you can vote again ${discordTime(vote.expiresAt, "R")}`}`;
        });
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle("Vote For Me")
                .setDescription([
                    "Voting helps more people find me, thank you!",
                    "",
                    ...lines,
                    "",
                    `You've voted **${total.toLocaleString()}** time${total === 1 ? "" : "s"}.`,
                ].join("\n"))
                .toJSON(true),
            components: new ComponentBuilder<MessageActionRow>(3)
                .addURLButton({ url: VoteLists.topgg.url(this.user.id), label: "top.gg" })
                .addURLButton({ url: VoteLists.discordbotlist.url(this.user.id), label: "discordbotlist.com" })
                .addURLButton({ url: VoteLists.discordlist.url(this.user.id), label: "discordlist.gg" })
                .toJSON(),
        });
    });
