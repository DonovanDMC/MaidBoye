import { MessageFlags } from "oceanic.js";

import UserConfig from "../../../db/Models/UserConfig.ts";
import { t } from "../../../i18n/index.ts";
import { getTags, Orders, searchPosts, showPost } from "../../../util/E621Search.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";
import { SEARCH_FAILED } from "../../applicationCommands/nsfw/e621.ts";

import type { ValidLocation } from "../../../util/cmd/Command.ts";

export default defineComponent<ValidLocation.BOTH, { dir: -2 | -1 | 1 | 2; index: number; order: number; tags: string }>({
    command: "e621",
    action: "nav",
    async handle(interaction, data) {
        const tags = await getTags(data.tags);
        if (tags === null) {
            await interaction.reply({ content: t("commands.e621.expired"), flags: MessageFlags.EPHEMERAL });
            return;
        }
        await interaction.deferUpdate();
        if (!tags.some(tag => tag.startsWith("order:"))) tags.push(`order:${Orders[data.order] ?? "favcount"}`);
        const { e621NoVideo, e621NoFlash, e621ThumbnailType } = (await UserConfig.get(interaction.user.id)).preferences;
        const result = await searchPosts(tags, e621NoVideo, e621NoFlash);
        if (result === null || result.posts.length === 0) {
            await interaction.createFollowup({ content: result === null ? SEARCH_FAILED : t("commands.e621.noResults", 0), flags: MessageFlags.EPHEMERAL });
            return;
        }
        const { posts } = result;
        let index = { [-2]: 0, [-1]: data.index - 1, 1: data.index + 1, 2: posts.length - 1 }[data.dir];
        if (index < 0) index = posts.length - 1;
        if (index > posts.length - 1) index = 0;
        await showPost(interaction, data.order, index, posts, data.tags, e621ThumbnailType);
    },
});
