import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type InteractionContent, type MessageActionRow } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command, { type CommandInteraction, type ComponentInteraction, ValidLocation } from "../../../util/cmd/Command.ts";
import { emojis, Icons, Leaderboard } from "../../../util/Constants.ts";
import { formatCoins, getCoinLeaderboard, getCurrency } from "../../../util/Economy.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { getLeaderboard } from "../../../util/Leveling.ts";
import State from "../../../util/State.ts";
import { elapsed, now } from "../../../util/Time.ts";

import type MaidBoye from "../../../Client.ts";

export type LeaderboardKind = "levels" | "coins";
export type LeaderboardScope = "server" | "global";
export type LeaderboardType = `${LeaderboardKind}-${LeaderboardScope}`;

// buttons on leaderboards from before both had a scope
const OLD_TYPES: Record<string, LeaderboardType> = { global: "levels-global", server: "levels-server", coins: "coins-global" };
export const leaderboardType = (type: string): LeaderboardType => OLD_TYPES[type] ?? type as LeaderboardType;

export async function getPage(this: MaidBoye, interaction: CommandInteraction<ValidLocation.GUILD> | ComponentInteraction<ValidLocation.GUILD>, type: LeaderboardType, page: number): Promise<InteractionContent> {
    const start = now();
    const [kind, scope] = type.split("-") as [LeaderboardKind, LeaderboardScope];
    let lines: Array<string>, total: number;
    const position = (i: number): number => ((page - 1) * Leaderboard.perPage) + i + 1;
    if (kind === "coins") {
        const currency = await getCurrency(interaction.guildID);
        const result = await getCoinLeaderboard(page, Leaderboard.perPage, scope === "server" ? (user): boolean => interaction.guild.members.has(user) : undefined);
        total = result.total;
        lines = await Promise.all(result.values.map(async (entry, i) => t("commands.leaderboard.coinsLine", position(i), (await this.getUser(entry.user))?.tag ?? entry.user, formatCoins(entry.balance, currency))));
    } else {
        const result = await getLeaderboard(scope === "global" ? null : interaction.guildID, page);
        total = result.total;
        lines = await Promise.all(result.values.map(async (entry, i) => {
            const user = await this.getUser(entry.user);
            return t("commands.leaderboard.line", position(i), user === null ? `[${entry.user}:${entry.guild}]` : user.tag, entry.xp.level, entry.xp.leftover, entry.xp.leftover + entry.xp.needed);
        }));
    }
    const pages = Math.ceil(total / Leaderboard.perPage);
    if (total === 0) return { content: t(kind === "coins" ? "commands.leaderboard.coinsEmpty" : "commands.leaderboard.empty") };
    if (lines.length === 0) return { content: t("common.onlyPages", pages) };
    const nav = (to: number): string => State.new(interaction.user.id, "leaderboard", "nav").with("page", to).with("type", type).encode();
    return {
        embeds: makeEmbed(true, interaction.user)
            .setTitle(kind === "coins" ? t("commands.leaderboard.coinsTitle", scope === "global") : t("commands.leaderboard.title", scope === "global"))
            .setDescription(lines.join("\n"))
            .setFooter(t("commands.leaderboard.footer", t("common.page", page, pages), elapsed(start)), Icons.bot)
            .toJSON(true),
        components: new ComponentBuilder<MessageActionRow>(2)
            .addInteractionButton({ customID: nav(page - 1), disabled: page <= 1, emoji: ComponentBuilder.emojiToPartial(emojis.default.back, "default"), label: t("common.buttons.previous"), style: ButtonColors.BLURPLE })
            .addInteractionButton({ customID: nav(page + 1), disabled: page >= pages, emoji: ComponentBuilder.emojiToPartial(emojis.default.next, "default"), label: t("common.buttons.next"), style: ButtonColors.BLURPLE })
            .addInteractionButton({ customID: State.exit(interaction.user.id), emoji: ComponentBuilder.emojiToPartial(emojis.default.x, "default"), label: t("common.buttons.exit"), style: ButtonColors.RED })
            .toJSON(),
    };
}

// a group of server and global, so each one shows up on its own when picking a command
const group = (name: LeaderboardKind): CommandOption => new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND_GROUP, name)
    .addOptions((["server", "global"] as const).map(scope => new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, scope)
        .addOption(new Command.Option(ApplicationCommandOptionTypes.NUMBER, "page"))));
type CommandOption = InstanceType<typeof Command.Option>;

export default new Command(import.meta.url, "leaderboard")
    .addOption(group("levels"))
    .addOption(group("coins"))
    .setOptionsParser((interaction): { page: number; type: LeaderboardType } => ({
        type: interaction.data.options.getSubCommand<[LeaderboardKind, LeaderboardScope]>(true).join("-") as LeaderboardType,
        // a number option, so it could be 2.5 or -1
        page: Math.max(1, Math.floor(interaction.data.options.getNumber("page") ?? 1)),
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setExecutor(async function (interaction, { type, page }) {
        await interaction.reply(await getPage.call(this, interaction, type, page));
    });
