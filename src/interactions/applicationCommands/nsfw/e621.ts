import { ApplicationCommandOptionTypes } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command from "../../../util/cmd/Command.ts";
import { Orders, searchPosts, showPost, storeTags } from "../../../util/E621Search.ts";

export const SEARCH_FAILED = t("commands.e621.searchFailed");

export default new Command(import.meta.url, "e621")
    .setRestrictions("nsfw")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "tags").setAutocomplete(true))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "order")
        .setChoices([
            { name: t("commands.e621.orders.id"), value: "id" },
            { name: t("commands.e621.orders.-id"), value: "-id" },
            { name: t("commands.e621.orders.score"), value: "score" },
            { name: t("commands.e621.orders.-score"), value: "-score" },
            { name: t("commands.e621.orders.favcount"), value: "favcount" },
            { name: t("commands.e621.orders.-favcount"), value: "-favcount" },
            { name: t("commands.e621.orders.random"), value: "random" },
        ]))
    .setAck("ephemeral-user")
    .setCooldown(1e4)
    .setOptionsParser(interaction => ({
        tags: (interaction.data.options.getString("tags") ?? "").split(" ").filter(Boolean).slice(0, 40),
        order: (interaction.data.options.getString("order") ?? "favcount").trim(),
    }))
    .setUserLookup(true)
    .setExecutor(async function (interaction, { tags, order }, _gConfig, uConfig) {
        if (!tags.some(tag => tag.startsWith("order:"))) tags.push(`order:${order}`);
        const { e621NoVideo, e621NoFlash, e621ThumbnailType } = uConfig.preferences;
        const result = await searchPosts(tags, e621NoVideo, e621NoFlash);
        if (result === null) {
            await interaction.reply({ content: SEARCH_FAILED });
            return;
        }
        const { posts, total } = result;
        if (posts.length === 0) {
            await interaction.reply({ content: t("commands.e621.noResults", total) });
            return;
        }
        await showPost(interaction, Math.max(Orders.indexOf(order), 0), 0, posts, await storeTags(tags), e621ThumbnailType);
    });
