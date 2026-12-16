import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { InteractionTypes, type MessageActionRow } from "oceanic.js";

import Redis from "../db/Redis.ts";
import { t } from "../i18n/index.ts";

import { Icons } from "./Constants.ts";
import { makeEmbed } from "./Embeds.ts";
import { getLogger } from "./Logger.ts";
import E621 from "./req/E621.ts";
import { limited } from "./req/RateLimit.ts";
import Yiffy from "./req/Yiffy.ts";
import State from "./State.ts";
import { decode, encode } from "./TextEncoding.ts";

import type { CommandInteraction, ComponentInteraction } from "./cmd/Command.ts";
import type { E621ThumbnailType } from "./Constants.ts";
import type { ThumbPromise } from "yiffy";

// buttons save the position, so these can't be reordered
export const Orders = ["id", "-id", "score", "-score", "favcount", "-favcount", "random"];

export interface E621Post {
    files: { meta: { ext: string; md5: string }; original: { url: string | null } };
    id: number;
    stats: { fav_count: number; score: { total: number } };
    tags: { artist: Array<string>; general: Array<string> };
}

const VIDEO = new Set(["webm", "mp4"]);
// against discord's tos
const BLOCKED_TAGS = new Set(["young"]);

export async function searchPosts(tags: Array<string>, noVideo: boolean, noFlash: boolean): Promise<{ posts: Array<E621Post>; total: number } | null> {
    const results = await limited("e621.net", async () => E621.posts.search({ tags: tags.join(" "), limit: 100, mode: "extended" })).catch((err: unknown) => {
        getLogger("e621").error("Failed to search:", err);
        return null;
    }) as Array<E621Post> | null;
    if (results === null) return null;
    const posts = results.filter(post => !post.tags.general.some(tag => BLOCKED_TAGS.has(tag))
        && !(noVideo && VIDEO.has(post.files.meta.ext))
        && !(noFlash && post.files.meta.ext === "swf"));
    return { posts, total: results.length };
}

// the buttons only have room for an id, so the tags are kept in redis
const TAGS_TTL = 30 * 86_400;
export async function storeTags(tags: Array<string>): Promise<string> {
    const id = new Bun.CryptoHasher("md5").update(tags.join(" ")).digest("hex");
    await Redis.set(`e621-tags:${id}`, encode(tags.join(" ")), "EX", String(TAGS_TTL));
    return id;
}

export async function getTags(id: string): Promise<Array<string> | null> {
    const value = await Redis.get(`e621-tags:${id}`);
    if (value === null) return null;
    await Redis.expire(`e621-tags:${id}`, TAGS_TTL);
    return decode(value).split(" ");
}

const pendingThumbs = new Map<string, { post: number; promise: ThumbPromise }>();

function navButton(interaction: CommandInteraction | ComponentInteraction, state: string, order: number, index: number, dir: number, label: string, disabled: boolean): Parameters<ComponentBuilder["addInteractionButton"]>[0] {
    return { customID: State.new(interaction.user.id, "e621", "nav").with("tags", state).with("order", order).with("index", index).with("dir", dir).encode(), disabled, label, style: ButtonColors.BLURPLE };
}

export async function showPost(interaction: CommandInteraction | ComponentInteraction, order: number, index: number, posts: Array<E621Post>, state: string, thumbType: E621ThumbnailType): Promise<void> {
    const post = posts[index];
    if (post === undefined) throw new Error(`No post to show (total: ${posts.length}, index: ${index}, state: ${state})`);
    const { ext } = post.files.meta;
    const link = `https://e621.net/posts/${post.id}`;
    const embed = makeEmbed(true, interaction.user)
        .setTitle(t("commands.e621.artist", post.tags.artist.filter(tag => !["sound_warning", "conditional_dnp"].includes(tag)).join(", ")))
        .setFooter(t("commands.e621.footer", index + 1, posts.length, post.stats.score.total, post.stats.fav_count), Icons.bot);
    const thumb = VIDEO.has(ext) && thumbType !== "none";
    if (VIDEO.has(ext)) {
        embed.setDescription(t("commands.e621.video", link, thumb));
        if (thumb) embed.setImage("https://assets.maid.gay/loading.gif");
    } else if (ext === "swf") {
        embed.setDescription(t("commands.e621.flash", link));
    } else if (post.files.original.url !== null) {
        embed.setImage(post.files.original.url);
    }
    const content = {
        embeds: embed.toJSON(true),
        components: new ComponentBuilder<MessageActionRow>()
            .addInteractionButton(navButton(interaction, state, order, index, -2, t("commands.e621.first"), index === 0))
            .addInteractionButton(navButton(interaction, state, order, index, -1, t("commands.e621.previous"), posts.length === 1))
            .addInteractionButton(navButton(interaction, state, order, index, 1, t("commands.e621.next"), posts.length === 1))
            .addInteractionButton(navButton(interaction, state, order, index, 2, t("commands.e621.last"), index === posts.length - 1))
            .addURLButton({ label: t("commands.e621.openExternally"), url: link })
            .toJSON(),
    };
    let message;
    if (interaction.type === InteractionTypes.APPLICATION_COMMAND) message = await interaction.reply(content).then(async () => interaction.getOriginal());
    // nav buttons defer before searching
    else message = interaction.acknowledged ? await interaction.editOriginal(content) : await interaction.editParent(content).then(() => interaction.message);

    pendingThumbs.get(message.id)?.promise.cancel();
    pendingThumbs.delete(message.id);
    if (!thumb) return;
    const promise = Yiffy.thumbs.create(post.files.meta.md5, "png");
    pendingThumbs.set(message.id, { post: post.id, promise });
    const url = await promise.catch(() => null);
    if (pendingThumbs.get(message.id)?.post !== post.id) return;
    pendingThumbs.delete(message.id);
    if (url !== null) await interaction.editOriginal({ embeds: embed.setImage(url).toJSON(true) });
}
