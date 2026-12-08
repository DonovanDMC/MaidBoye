import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type InteractionContent, type MessageActionRow } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command, { type CommandInteraction, type ComponentInteraction, ValidLocation } from "../../../util/cmd/Command.ts";
import { emojis, Icons, Leaderboard } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { getLeaderboard } from "../../../util/Leveling.ts";
import State from "../../../util/State.ts";
import { elapsed, now } from "../../../util/Time.ts";

import type MaidBoye from "../../../Client.ts";

export type LeaderboardType = "global" | "server";

export async function getPage(this: MaidBoye, interaction: CommandInteraction<ValidLocation.GUILD> | ComponentInteraction<ValidLocation.GUILD>, type: LeaderboardType, page: number): Promise<InteractionContent> {
    const start = now();
    const { values, total } = await getLeaderboard(type === "global" ? null : interaction.guildID, page);
    const pages = Math.ceil(total / Leaderboard.perPage);
    if (total === 0) return { content: t("commands.leaderboard.empty") };
    if (values.length === 0) return { content: t("common.onlyPages", pages) };
    const lines = await Promise.all(values.map(async (entry, i) => {
        const user = await this.getUser(entry.user);
        return t("commands.leaderboard.line", ((page - 1) * Leaderboard.perPage) + i + 1, user === null ? `[${entry.user}:${entry.guild}]` : user.tag, entry.xp.level, entry.xp.leftover, entry.xp.leftover + entry.xp.needed);
    }));
    const nav = (to: number): string => State.new(interaction.user.id, "leaderboard", "nav").with("page", to).with("type", type).encode();
    return {
        embeds: makeEmbed(true, interaction.user)
            .setTitle(t("commands.leaderboard.title", type === "global"))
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

const pageOption = (): CommandOption => new Command.Option(ApplicationCommandOptionTypes.NUMBER, "page");
type CommandOption = InstanceType<typeof Command.Option>;

export default new Command(import.meta.url, "leaderboard")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "global").addOption(pageOption()))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "server").addOption(pageOption()))
    .setOptionsParser(interaction => ({
        type: interaction.data.options.getSubCommand<[LeaderboardType]>(true)[0],
        // a number option, so it could be 2.5 or -1
        page: Math.max(1, Math.floor(interaction.data.options.getNumber("page") ?? 1)),
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setExecutor(async function (interaction, { type, page }) {
        await interaction.reply(await getPage.call(this, interaction, type, page));
    });
