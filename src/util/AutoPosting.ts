import { EmbedBuilder } from "@oceanicjs/builders";
import { ChannelTypes } from "oceanic.js";

import AutoPostingEntry, { type AutoPostingTime, AutoPostingTypes, ValidAutoPostingTimes } from "../db/Models/AutoPostingEntry.ts";

import { Colors, Icons } from "./Constants.ts";
import { getLogger } from "./Logger.ts";
import cheweyAPI from "./req/CheweyApi.ts";
import Yiffy from "./req/Yiffy.ts";

import type MaidBoye from "../Client.ts";
import type { JSONResponse, StringCategories } from "yiffy";

const log = getLogger("AutoPosting");

const Titles: Record<AutoPostingTypes, string> = {
    [AutoPostingTypes.BIRB]: "Birb!",
    [AutoPostingTypes.BLEP]: "Blep!",
    [AutoPostingTypes.BUNNY]: "Bunny!",
    [AutoPostingTypes.CAT]: "Meow!",
    [AutoPostingTypes.DIKDIK]: "Dik-Dik!",
    [AutoPostingTypes.DOG]: "Woof!",
    [AutoPostingTypes.DUCK]: "Quack!",
    [AutoPostingTypes.FOX]: "Screeeeee!",
    [AutoPostingTypes.KOALA]: "Koala!",
    [AutoPostingTypes.OTTER]: "Cuuuute!",
    [AutoPostingTypes.OWL]: "Hoot Hoot!",
    [AutoPostingTypes.PANDA]: "Panda!",
    [AutoPostingTypes.SNEK]: "Snek!",
    [AutoPostingTypes.TURTLE]: "Turtle!",
    [AutoPostingTypes.RED_PANDA]: "Wah!",
    [AutoPostingTypes.WOLF]: "*Snarl*",
    [AutoPostingTypes.BOOP]: "Boop!",
    [AutoPostingTypes.CUDDLE]: "Awww!",
    [AutoPostingTypes.FLOP]: "Flop!",
    [AutoPostingTypes.FURSUIT]: "Fursuit!",
    [AutoPostingTypes.HOLD]: "Gotchu!",
    [AutoPostingTypes.HOWL]: "Awooo!",
    [AutoPostingTypes.HUG]: "Hug!",
    [AutoPostingTypes.KISS]: "Smooch!",
    [AutoPostingTypes.LICK]: "Lickies!",
    [AutoPostingTypes.BULGE_YIFF]: "Bulge!",
    [AutoPostingTypes.ANDROMORPH_YIFF]: "Andromorph Yiff!",
    [AutoPostingTypes.GAY_YIFF]: "Gay Yiff!",
    [AutoPostingTypes.GYNOMORPH_YIFF]: "Gynomorph Yiff!",
    [AutoPostingTypes.LESBIAN_YIFF]: "Lesbian Yiff!",
    [AutoPostingTypes.STRAIGHT_YIFF]: "Straight Yiff!",
};

const YiffyCategories: Partial<Record<AutoPostingTypes, StringCategories>> = {
    [AutoPostingTypes.BIRB]: "animals.birb",
    [AutoPostingTypes.BLEP]: "animals.blep",
    [AutoPostingTypes.DIKDIK]: "animals.dikdik",
    [AutoPostingTypes.BOOP]: "furry.boop",
    [AutoPostingTypes.CUDDLE]: "furry.cuddle",
    [AutoPostingTypes.FLOP]: "furry.flop",
    [AutoPostingTypes.FURSUIT]: "furry.fursuit",
    [AutoPostingTypes.HOLD]: "furry.hold",
    [AutoPostingTypes.HOWL]: "furry.howl",
    [AutoPostingTypes.HUG]: "furry.hug",
    [AutoPostingTypes.KISS]: "furry.kiss",
    [AutoPostingTypes.LICK]: "furry.lick",
    [AutoPostingTypes.BULGE_YIFF]: "furry.bulge",
    [AutoPostingTypes.ANDROMORPH_YIFF]: "furry.yiff.andromorph",
    [AutoPostingTypes.GAY_YIFF]: "furry.yiff.gay",
    [AutoPostingTypes.GYNOMORPH_YIFF]: "furry.yiff.gynomorph",
    [AutoPostingTypes.LESBIAN_YIFF]: "furry.yiff.lesbian",
    [AutoPostingTypes.STRAIGHT_YIFF]: "furry.yiff.straight",
};

const CheweyImages: Partial<Record<AutoPostingTypes, () => Promise<string>>> = {
    [AutoPostingTypes.BUNNY]: async () => cheweyAPI().images.rabbit(),
    [AutoPostingTypes.CAT]: async () => cheweyAPI().images.cat(),
    [AutoPostingTypes.DOG]: async () => cheweyAPI().images.dog(),
    [AutoPostingTypes.DUCK]: async () => cheweyAPI().images.duck(),
    [AutoPostingTypes.FOX]: async () => cheweyAPI().images.fox(),
    [AutoPostingTypes.KOALA]: async () => cheweyAPI().images.koala(),
    [AutoPostingTypes.OTTER]: async () => cheweyAPI().images.otter(),
    [AutoPostingTypes.OWL]: async () => cheweyAPI().images.owl(),
    [AutoPostingTypes.PANDA]: async () => cheweyAPI().images.panda(),
    [AutoPostingTypes.SNEK]: async () => cheweyAPI().images.snake(),
    [AutoPostingTypes.TURTLE]: async () => cheweyAPI().images.turtle(),
    [AutoPostingTypes.RED_PANDA]: async () => cheweyAPI().images["red-panda"](),
    [AutoPostingTypes.WOLF]: async () => cheweyAPI().images.wolf(),
};

type Bulk = Partial<Record<StringCategories, Array<JSONResponse>>>;
interface Image { api: string; sources: Array<string>; url: string; viewURL: string }

async function getBulk(entries: Array<AutoPostingEntry>): Promise<Bulk> {
    const counts: Partial<Record<StringCategories, number>> = {};
    for (const entry of entries) {
        const category = YiffyCategories[entry.type];
        if (category) counts[category] = (counts[category] ?? 0) + 1;
    }
    if (Object.keys(counts).length === 0) return {};
    return Yiffy.images.getBulk(counts).catch((err: unknown) => {
        log.error("Failed to get the bulk images, falling back to one at a time:", err);
        return {};
    });
}

async function getImage(type: AutoPostingTypes, bulk: Bulk): Promise<Image> {
    const category = YiffyCategories[type];
    if (category) {
        const img = bulk[category]?.shift() ?? (await Yiffy.images.getBulk({ [category]: 1 }))[category][0];
        if (!img) throw new Error(`No image returned for ${category}`);
        return { api: "YiffyAPI", sources: img.sources, url: img.url, viewURL: img.shortURL };
    }
    const url = await CheweyImages[type]!();
    return { api: "CheweyAPI", sources: [], url, viewURL: url };
}

function sourceLink(source: string): string | null {
    try {
        return `[[Source (${new URL(source).hostname})](${source})]`;
    } catch {
        return null;
    }
}

async function crosspost(client: MaidBoye, channelID: string, messageID: string): Promise<void> {
    const channel = client.getChannel(channelID);
    if (channel?.type !== ChannelTypes.GUILD_ANNOUNCEMENT || !channel.permissionsOf(client.user.id).has("MANAGE_MESSAGES")) return;
    await client.rest.channels.crosspostMessage(channelID, messageID).catch((err: unknown) => {
        log.warn(`Failed to crosspost ${messageID} in ${channelID}:`, err);
    });
}

async function post(client: MaidBoye, entry: AutoPostingEntry, bulk: Bulk): Promise<void> {
    const image = await getImage(entry.type, bulk);
    // webhooks can't have components, so the links are in the description
    const messageID = await entry.execute(client, {
        embeds: new EmbedBuilder()
            .setTitle(Titles[entry.type])
            .setFooter("Automatically Posted")
            .setTimestamp(new Date().toISOString())
            .setImage(image.url)
            .setAuthor(image.api, Icons.bot)
            .setColor(Colors.gold)
            .setDescription([`[[Full Image](${image.viewURL})]`, ...image.sources.map(sourceLink).filter(link => link !== null)])
            .toJSON(true),
    });
    if (messageID !== null) await crosspost(client, entry.channelID, messageID);
}

export async function runAutoPosting(client: MaidBoye, times: Array<AutoPostingTime>): Promise<void> {
    const entries = (await Promise.all(times.map(async time => AutoPostingEntry.getTime(time)))).flat();
    if (entries.length === 0) return;
    log.info(`Running ${times.map(time => `${time}m`).join(", ")} (${entries.length} entries)`);
    const bulk = await getBulk(entries);
    for (const entry of entries) {
        await post(client, entry, bulk).catch((err: unknown) => {
            log.error(`Failed to post entry ${entry.id} (${entry.typeName}):`, err);
        });
    }
}

let started = false;
export function startAutoPosting(client: MaidBoye): void {
    if (started) return;
    started = true;
    // starts at the current minute, so a restart doesn't post twice in the same one
    let lastMinute = Math.floor(Date.now() / 60_000);
    // intervals drift, so this checks for a new minute instead of waiting for second 0
    setInterval(() => {
        const minute = Math.floor(Date.now() / 60_000);
        if (minute === lastMinute) return;
        lastMinute = minute;
        const now = new Date(minute * 60_000).getMinutes();
        const times = ValidAutoPostingTimes.filter(time => now % time === 0) as Array<AutoPostingTime>;
        if (times.length !== 0) void runAutoPosting(client, times).catch((err: unknown) => { log.error("AutoPosting run failed:", err); });
    }, 1000);
}
