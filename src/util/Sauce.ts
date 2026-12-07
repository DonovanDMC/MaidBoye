import { STATUS_CODES } from "node:http";

import Config from "../config/Config.ts";

import E621 from "./req/E621.ts";
import { type FemboyFansPost, getPost as getFemboyFansPost, getPostByMD5 as getFemboyFansPostByMD5, queryIQDB as queryFemboyFansIQDB } from "./req/FemboyFans.ts";
import { proxiedFetch, readBody } from "./req/Proxy.ts";
import { limited } from "./req/RateLimit.ts";
import { sauceNAO } from "./req/SauceNao.ts";
import Yiffy from "./req/Yiffy.ts";
import { validateURL } from "./Strings.ts";

export class PreCheckError extends Error {
    override name = "PreCheckError";
}

export type SauceMethod = "e621" | "femboyfans" | "ffiqdb" | "iqdb" | "saucenao" | "yiffy2";
export interface SauceResult {
    e621: { id: number; sources: Array<string> } | null;
    femboyFans: FemboyFansPost | null;
    method: SauceMethod | null;
    rateLimited: boolean;
    score: number;
    sources: Array<string>;
    tried: Array<SauceMethod>;
    url: string;
}

const YIFF_ROCKS = /(?:https?:\/\/)?yiff\.rocks\/([\w-]+)/;
const E621_FILE = /(?:https?:\/\/)?static\d\.(?:e621|e926)\.net\/data\/(?:sample\/)?(?:[\da-z]{2}\/){2}([\da-z]+)\.[\da-z]+/;
const YIFFY2_FILE = /(?:https?:\/\/)?(?:v2\.yiff\.media|yiff\.media\/V2)\/(?:.*\/)+([\da-z]+)\.[\da-z]+/;
const FEMBOYFANS_FILE = /(?:https?:\/\/)?static\.femboy\.fan\/(?:.*\/)+([\da-z]+)\.[\da-z]+/;
const MAX_IMAGE = 10 * 1024 * 1024;
const SAUCENAO_DBS = [29, 40, 41, 42];

// both of these throw on a 404 instead of returning null
async function e621Post(id: number): Promise<SauceResult["e621"]> {
    const post = await limited("e621.net", async () => E621.posts.get(id)).catch(() => null);
    if (post === null) return null;
    // a deleted post's parent is usually the same image
    if (post.flags.deleted && post.relationships.parent_id !== null) {
        const parent = await e621Post(post.relationships.parent_id);
        if (parent !== null) return parent;
    }
    return { id: post.id, sources: post.sources };
}

async function e621PostByMD5(md5: string): Promise<SauceResult["e621"]> {
    const post = await limited("e621.net", async () => E621.posts.search({ md5 })).catch(() => null);
    return post === null ? null : e621Post(post.id);
}

async function femboyFansPost(post: FemboyFansPost | null): Promise<FemboyFansPost | null> {
    if (post?.flags.deleted && post.relationships.parent_id !== null) return await getFemboyFansPost(post.relationships.parent_id).catch(() => null) ?? post;
    return post;
}

async function yiffyByMD5(md5: string): Promise<{ sources: Array<string>; url: string } | null> {
    return Yiffy.images.getImage(md5).catch(() => null);
}

async function fromYiffy(result: SauceResult, sources: Array<string>): Promise<void> {
    const ff = sources.map(source => /^https:\/\/femboy\.fan\/posts\/(\d+)/.exec(source)?.[1]).find(id => id !== undefined);
    if (ff !== undefined && (result.femboyFans = await femboyFansPost(await getFemboyFansPost(Number(ff)).catch(() => null)))) {
        result.method = "femboyfans";
        return;
    }
    const e6 = sources.map(source => /^https:\/\/e621\.net\/posts\/(\d+)/.exec(source)?.[1]).find(id => id !== undefined);
    if (e6 !== undefined && (result.e621 = await e621Post(Number(e6)))) {
        result.method = "e621";
        return;
    }
    result.method = "yiffy2";
    result.sources = sources;
}

// e621 doesn't take uploads, it fetches the url itself (and refuses hosts it doesn't trust)
async function e621IQDB(url: string, similarity: number): Promise<{ post_id: number; score: number } | null> {
    const query = new URLSearchParams({ "search[url]": url, "search[score_cutoff]": String(similarity) });
    const { user, apiKey } = Config.e621;
    const res = await limited("e621.net", async () => fetch(`https://e621.net/iqdb_queries.json?${query.toString()}`, {
        headers: { "User-Agent": Config.userAgent, ...(user && apiKey ? { Authorization: `Basic ${Buffer.from(`${user}:${apiKey}`).toString("base64")}` } : {}) },
    })).catch(() => null);
    if (res?.status !== 200) return null;
    // no results come back as {"posts":[]}
    const results = await res.json() as Array<{ post_id: number; score: number }> | { posts: [] };
    return Array.isArray(results) ? results.toSorted((a, b) => b.score - a.score)[0] ?? null : null;
}

async function iqdbThumbnail(url: string): Promise<Uint8Array | null> {
    const res = await proxiedFetch(url).catch(() => null);
    if (res?.status !== 200) {
        await res?.body?.cancel().catch(() => null);
        return null;
    }
    const content = await readBody(res, MAX_IMAGE);
    if (content === null) return null;
    try {
        const { format } = await new Bun.Image(content).metadata();
        if (!["jpeg", "png", "webp"].includes(format)) return null;
        // kept as png, so femboy.fan flattens transparency the same way it did for its own copies
        return await new Bun.Image(content).resize(150, 150, { fit: "inside", withoutEnlargement: true }).png().bytes();
    } catch {
        return null;
    }
}

function empty(url: string): SauceResult {
    return { e621: null, femboyFans: null, method: null, rateLimited: false, score: 0, sources: [], tried: [], url };
}

export async function findSauce(input: string, similarity: number, { check = true, useSauceNAO = true } = {}): Promise<SauceResult | null> {
    if (!validateURL(input)) return null;
    if (check) {
        const head = await proxiedFetch(input, "HEAD").catch(() => null);
        if (head?.status !== 200 && head?.status !== 204) {
            throw new PreCheckError(`A pre-check failed when trying to fetch the image "${input}".\nA \`HEAD\` request ${head ? `returned a non 2XX response (${head.status} ${STATUS_CODES[head.status] ?? "UNKNOWN"})` : "failed"}\n\nThis means we either can't access the file, the server is configured incorrectly, or the file does not exist.`);
        }
    }
    let match: RegExpExecArray | null;
    if ((match = YIFF_ROCKS.exec(input))) {
        const short = await Yiffy.shortener.get(match[1]!).catch(() => null);
        if (short !== null) input = short.fullURL;
    }
    const result = empty(input);
    if ((match = FEMBOYFANS_FILE.exec(input))) {
        result.tried.push("femboyfans");
        if ((result.femboyFans = await femboyFansPost(await getFemboyFansPostByMD5(match[1]!).catch(() => null)))) {
            result.method = "femboyfans";
            return result;
        }
    }
    if ((match = E621_FILE.exec(input))) {
        result.tried.push("e621");
        if ((result.e621 = await e621PostByMD5(match[1]!))) {
            result.method = "e621";
            return result;
        }
    }
    if ((match = YIFFY2_FILE.exec(input))) {
        result.tried.push("yiffy2");
        const image = await yiffyByMD5(match[1]!);
        if (image !== null) {
            await fromYiffy(result, image.sources);
            return result;
        }
    }
    const thumbnail = await iqdbThumbnail(input);
    if (thumbnail !== null) {
        result.tried.push("ffiqdb");
        const ff = await queryFemboyFansIQDB(thumbnail, similarity).catch(() => null);
        if (ff !== null && (result.femboyFans = await femboyFansPost(await getFemboyFansPost(ff.post_id).catch(() => null)))) {
            result.method = "ffiqdb";
            result.score = ff.score;
            return result;
        }
        result.tried.push("iqdb");
        const e6 = await e621IQDB(input, similarity);
        if (e6 !== null && (result.e621 = await e621Post(e6.post_id))) {
            result.method = "iqdb";
            result.score = e6.score;
            return result;
        }
    }
    if (useSauceNAO && Config.saucenaoAPIKey !== null) {
        result.tried.push("saucenao");
        const results = await sauceNAO(input, SAUCENAO_DBS);
        if (results === "RateLimited") result.rateLimited = true;
        else if (results !== null) {
            const top = results.filter(r => Number(r.header.similarity) >= similarity && r.data.ext_urls?.length).toSorted((a, b) => Number(b.header.similarity) - Number(a.header.similarity))[0];
            if (top) {
                result.method = "saucenao";
                result.score = Number(top.header.similarity);
                result.sources = top.data.ext_urls!.map(url => url.replace("posts/show", "posts"));
            }
        }
    }
    return result;
}

export async function sauceByMD5(md5: string): Promise<SauceResult | null> {
    const result = empty("");
    if ((result.femboyFans = await femboyFansPost(await getFemboyFansPostByMD5(md5).catch(() => null)))) {
        result.method = "femboyfans";
        result.url = result.femboyFans.file.url ?? "";
        return result;
    }
    if ((result.e621 = await e621PostByMD5(md5))) {
        result.method = "e621";
        return result;
    }
    const image = await yiffyByMD5(md5);
    if (image === null) return null;
    result.url = image.url;
    await fromYiffy(result, image.sources);
    return result;
}

export function sauceLinks(result: SauceResult): Array<string> {
    const links = result.e621 ? [`https://e621.net/posts/${result.e621.id}`, ...result.e621.sources]
        : result.femboyFans ? [`https://femboy.fan/posts/${result.femboyFans.id}`, ...result.femboyFans.sources]
            : result.sources;
    return [...new Set(links)];
}
