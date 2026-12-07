import { ApplicationCommandOptionTypes } from "oceanic.js";

import Command from "../../../util/cmd/Command.ts";
import { Orders, searchPosts, showPost, storeTags } from "../../../util/E621Search.ts";

export const SEARCH_FAILED = "An error occurred while searching e621. Please try again later. You can also check <https://status.e621.ws> to see if e621 is down.";

export default new Command(import.meta.url, "e621")
    .setDescription("Search for posts from e621")
    .setRestrictions("nsfw")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "tags").setDescription("The tags to search with - autocomplete supported").setAutocomplete(true))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "order")
        .setDescription("The ordering of posts (default: Highest Favorites First)")
        .setChoices([
            { name: "Oldest First", value: "id" },
            { name: "Newest First", value: "-id" },
            { name: "Highest Score First", value: "score" },
            { name: "Lowest Score First", value: "-score" },
            { name: "Highest Favorites First", value: "favcount" },
            { name: "Lowest Favorites First", value: "-favcount" },
            { name: "Random", value: "random" },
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
            await interaction.reply({ content: `Search returned no results.${total === 0 ? "" : ` (${total} posts were filtered out due to Discord ToS or your preferences)`}` });
            return;
        }
        await showPost(interaction, Math.max(Orders.indexOf(order), 0), 0, posts, await storeTags(tags), e621ThumbnailType);
    });
