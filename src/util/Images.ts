import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import {
    type AnyInteractionChannel,
    ButtonStyles,
    CategoryChannel,
    ChannelTypes,
    ComponentTypes,
    GuildChannel,
    InteractionTypes,
    type MessageActionRow,
    StageChannel,
    ThreadChannel,
    type Uncached,
} from "oceanic.js";

import Command, { type CommandInteraction, type ComponentInteraction } from "./cmd/Command.ts";
import { Colors, Icons } from "./Constants.ts";
import { makeEmbed } from "./Embeds.ts";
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
    return { type: ComponentTypes.ACTION_ROW, components: [{ type: ComponentTypes.BUTTON, label: "Image Source", style: ButtonStyles.LINK, url: source }] };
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
        return { url: img.url, link: img.shortURL, source: img.sources[0] };
    } };
}

const GENERIC: Record<string, GenericImage> = {
    "birb": yiffy("Birb!", async () => Yiffy.images.animals.birb()),
    "bunny": chewey("Bun-Bun!", async () => cheweyAPI().images.rabbit()),
    "cat": chewey("kitty!", async () => cheweyAPI().images.cat()),
    "dikdik": yiffy("Dik-Dik!", async () => Yiffy.images.animals.dikdik()),
    "dog": chewey("Wool Woof!", async () => cheweyAPI().images.dog()),
    "duck": chewey("Quack!", async () => cheweyAPI().images.duck()),
    "fox": chewey("Screeeeee!", async () => cheweyAPI().images.fox()),
    "koala": chewey("Koala!", async () => cheweyAPI().images.koala()),
    "otter": chewey("Cuuuuute!", async () => cheweyAPI().images.otter()),
    "owl": chewey("Hoot Hoot!", async () => cheweyAPI().images.owl()),
    "panda": chewey("Panda!", async () => cheweyAPI().images.panda()),
    "snek": chewey("Snek!", async () => cheweyAPI().images.snake()),
    "turtle": chewey("Tortle!", async () => cheweyAPI().images.turtle()),
    "wah": chewey("Wah!", async () => cheweyAPI().images["red-panda"]()),
    "wolf": chewey("Wolf!", async () => cheweyAPI().images.wolf()),
    "fursuit": yiffy("Fursuit!", async () => Yiffy.images.furry.fursuit()),
    "fursuitbutt": yiffy("Fursuit Butt!", async () => Yiffy.images.furry.butts()),
    "bulge": yiffy("Bulge!", async () => Yiffy.images.furry.bulge()),
    "yiff.gay": yiffy("Gay Yiff!", async () => Yiffy.images.furry.yiff.gay()),
    "yiff.straight": yiffy("Straight Yiff!", async () => Yiffy.images.furry.yiff.straight()),
    "yiff.lesbian": yiffy("Lesbian Yiff!", async () => Yiffy.images.furry.yiff.lesbian()),
    "yiff.gynomorph": yiffy("Gynomorph Yiff!", async () => Yiffy.images.furry.yiff.gynomorph()),
    "yiff.andromorph": yiffy("Andromorph Yiff!", async () => Yiffy.images.furry.yiff.andromorph()),
};

export async function sendGenericImage(interaction: CommandInteraction | ComponentInteraction, type: string): Promise<void> {
    if (!(type in GENERIC) && type.startsWith("yiff.")) type = "yiff.gay";
    const image = GENERIC[type];
    if (image === undefined) throw new Error(`Unknown generic image type "${type}"`);
    const { url, link, source } = await image.get();
    const content = {
        embeds: makeEmbed(true, interaction.user).setTitle(image.title).setImage(url).setColor(Colors.gold).toJSON(true),
        components: new ComponentBuilder<MessageActionRow>(3)
            .addURLButton({ label: "Full Image", url: link })
            .addURLButton({ disabled: source === undefined, label: "Source", url: source ?? "https://maid.gay" })
            .addInteractionButton({ customID: State.new(interaction.user.id, "generic-image", "new").with("type", type).encode(), label: "New Image", style: ButtonColors.GREY })
            .addInteractionButton({ customID: State.partialExit(), label: "Exit", style: ButtonColors.RED })
            .toJSON(),
    };
    await (interaction.type === InteractionTypes.APPLICATION_COMMAND ? interaction.reply(content) : interaction.editParent(content));
}

export function genericImageCommand(file: string, name: string): Command {
    return new Command(file, name)
        .setCooldown(1e4)
        .setAck("ephemeral-user")
        .setExecutor(async function (interaction) {
            await sendGenericImage(interaction, name);
        });
}
