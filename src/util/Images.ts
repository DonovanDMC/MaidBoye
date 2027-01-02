import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import {
    type AnyInteractionChannel,
    ButtonStyles,
    CategoryChannel,
    ChannelTypes,
    ComponentTypes,
    GuildChannel,
    InteractionTypes,
    MenuActionItemStyles,
    type MessageActionRow,
    StageChannel,
    ThreadChannel,
    type Uncached,
    type URLMenuActionItem,
} from "oceanic.js";

import { t } from "../i18n/index.ts";

import Command, { type CommandInteraction, type ComponentInteraction } from "./cmd/Command.ts";
import { Colors, Icons } from "./Constants.ts";
import { isV2, v2 } from "./Messages.ts";
import cheweyAPI from "./req/CheweyApi.ts";
import E621 from "./req/E621.ts";
import { limited } from "./req/RateLimit.ts";
import Yiffy from "./req/Yiffy.ts";
import State from "./State.ts";

import type { JSONResponse } from "yiffy";

export function isNSFW(channel: AnyInteractionChannel | Uncached | undefined): boolean {
    if (channel === undefined) return false;
    if (channel instanceof GuildChannel) {
        if (channel instanceof ThreadChannel) return channel.parent?.nsfw ?? false;
        if (channel instanceof CategoryChannel || channel instanceof StageChannel || !("nsfw" in channel)) return false;
        return (channel as { nsfw: boolean }).nsfw;
    }
    return !("type" in channel) || channel.type === ChannelTypes.DM;
}

export function sourceRow(source: string): MessageActionRow {
    return { type: ComponentTypes.ACTION_ROW, components: [{ type: ComponentTypes.BUTTON, label: t("media.imageSource"), style: ButtonStyles.LINK, url: source }] };
}

const E621_BLACKLIST = ["animated", "young", "human", "humanoid", "comic", "urine", "feces", "bestiality", "vore", "inflation", "diaper"].map(tag => `-${tag}`).join(" ");

async function getE621Image(tags: string, minScore = 250): Promise<{ files: { original: { url: string | null } }; id: number } | null> {
    const posts = await limited("e621.net", async () => E621.posts.search({ tags: `${tags} order:random score:>=${minScore} ${E621_BLACKLIST} rating:e`, limit: 100 })).catch(() => null);
    if (posts === null) return null;
    if (posts.length === 0) return minScore <= 0 ? null : getE621Image(tags, minScore - 50);
    return posts[Math.floor(Math.random() * posts.length)]!;
}

export type ReactionType = "cuddle" | "hug" | "kiss" | "lick";
const REACTIONS: Record<ReactionType, { e621: string; yiffy: () => Promise<JSONResponse> }> = {
    cuddle: { e621: "cuddling", yiffy: async () => Yiffy.images.furry.cuddle() },
    hug: { e621: "hug", yiffy: async () => Yiffy.images.furry.hug() },
    kiss: { e621: "kissing", yiffy: async () => Yiffy.images.furry.kiss() },
    lick: { e621: "~penis_lick ~cunnilingus", yiffy: async () => Yiffy.images.furry.lick() },
};

export async function getReactionImage(type: ReactionType, nsfw: boolean): Promise<{ source: string | null; url: string }> {
    const { e621, yiffy } = REACTIONS[type];
    if (nsfw) {
        const post = await getE621Image(e621);
        if (post?.files.original.url) return { url: post.files.original.url, source: `https://e621.net/posts/${post.id}` };
    }
    const img = await yiffy().catch(() => null);
    if (img === null) return { url: Icons.bot, source: null };
    return { url: img.url, source: img.sources[0] ?? null };
}

interface ImageResult { link: string; source?: string; url: string }
interface GenericImage { title: string; get(): Promise<ImageResult> }
function chewey(title: string, get: () => Promise<string>): GenericImage {
    return { title, async get(): Promise<ImageResult> {
        const url = await get();
        return { url, link: url };
    } };
}
function yiffy(title: string, get: () => Promise<JSONResponse>): GenericImage {
    return { title, async get(): Promise<ImageResult> {
        const img = await get();
        return { url: img.url, link: img.shortURL ?? img.url, source: img.sources[0] };
    } };
}

const GENERIC: Record<string, GenericImage> = {
    "birb": yiffy(t("media.titles.birb"), async () => Yiffy.images.animals.birb()),
    "bunny": chewey(t("media.titles.bunny"), async () => cheweyAPI().images.rabbit()),
    "cat": chewey(t("media.titles.cat"), async () => cheweyAPI().images.cat()),
    "dikdik": yiffy(t("media.titles.dikdik"), async () => Yiffy.images.animals.dikdik()),
    "dog": chewey(t("media.titles.dog"), async () => cheweyAPI().images.dog()),
    "duck": chewey(t("media.titles.duck"), async () => cheweyAPI().images.duck()),
    "fox": chewey(t("media.titles.fox"), async () => cheweyAPI().images.fox()),
    "koala": chewey(t("media.titles.koala"), async () => cheweyAPI().images.koala()),
    "otter": chewey(t("media.titles.otter"), async () => cheweyAPI().images.otter()),
    "owl": chewey(t("media.titles.owl"), async () => cheweyAPI().images.owl()),
    "panda": chewey(t("media.titles.panda"), async () => cheweyAPI().images.panda()),
    "snek": chewey(t("media.titles.snek"), async () => cheweyAPI().images.snake()),
    "turtle": chewey(t("media.titles.turtle"), async () => cheweyAPI().images.turtle()),
    "wah": chewey(t("media.titles.wah"), async () => cheweyAPI().images["red-panda"]()),
    "wolf": chewey(t("media.titles.wolf"), async () => cheweyAPI().images.wolf()),
    "fursuit": yiffy(t("media.titles.fursuit"), async () => Yiffy.images.furry.fursuit()),
    "fursuitbutt": yiffy(t("media.titles.fursuitbutt"), async () => Yiffy.images.furry.butts()),
    "bulge": yiffy(t("media.titles.bulge"), async () => Yiffy.images.furry.bulge()),
    "yiff.gay": yiffy(t("media.titles.yiff.gay"), async () => Yiffy.images.furry.yiff.gay()),
    "yiff.straight": yiffy(t("media.titles.yiff.straight"), async () => Yiffy.images.furry.yiff.straight()),
    "yiff.lesbian": yiffy(t("media.titles.yiff.lesbian"), async () => Yiffy.images.furry.yiff.lesbian()),
    "yiff.gynomorph": yiffy(t("media.titles.yiff.gynomorph"), async () => Yiffy.images.furry.yiff.gynomorph()),
    "yiff.andromorph": yiffy(t("media.titles.yiff.andromorph"), async () => Yiffy.images.furry.yiff.andromorph()),
};

export async function sendGenericImage(interaction: CommandInteraction | ComponentInteraction, type: string): Promise<void> {
    if (!(type in GENERIC) && type.startsWith("yiff.")) type = "yiff.gay";
    const image = GENERIC[type];
    if (image === undefined) throw new Error(`Unknown generic image type "${type}"`);
    const { url, link, source } = await image.get();
    const links: Array<URLMenuActionItem> = [{ type: ComponentTypes.MENU_ACTION_ITEM, label: t("media.fullImage"), style: MenuActionItemStyles.LINK, url: link }];
    if (source !== undefined) links.push({ type: ComponentTypes.MENU_ACTION_ITEM, label: t("media.source"), style: MenuActionItemStyles.LINK, url: source });
    const content = v2([
        {
            type: ComponentTypes.CONTAINER,
            accentColor: Colors.gold,
            components: [
                { type: ComponentTypes.SECTION, components: [{ type: ComponentTypes.TEXT_DISPLAY, content: `### ${image.title}` }], accessory: { type: ComponentTypes.OVERFLOW_MENU, groups: [{ components: links }] } },
                { type: ComponentTypes.MEDIA_GALLERY, items: [{ media: { url } }] },
            ],
        },
        // last, so partial exit only takes the buttons
        ...new ComponentBuilder<MessageActionRow>()
            .addInteractionButton({ customID: State.new(interaction.user.id, "generic-image", "new").with("type", type).encode(), label: t("media.newImage"), style: ButtonColors.GREY })
            .addInteractionButton({ customID: State.partialExit(), label: t("common.buttons.exit"), style: ButtonColors.RED })
            .toJSON(),
    ]);
    if (interaction.type === InteractionTypes.APPLICATION_COMMAND) await interaction.reply(content);
    // images sent before v2 still have an embed, which has to go for the message to switch over
    else await interaction.editParent(isV2(interaction.message) ? content : { ...content, content: "", embeds: [] });
}

export function genericImageCommand(file: string, name: string): Command {
    return new Command(file, name)
        .setCooldown(1e4)
        .setAck("ephemeral-user")
        .setExecutor(async function (interaction) {
            await sendGenericImage(interaction, name);
        });
}
