import Config from "../../config/Config.ts";
import { getLogger } from "../Logger.ts";

export interface FemboyFansPost {
    file: { md5: string; url: string | null };
    flags: { deleted: boolean };
    id: number;
    relationships: { parent_id: number | null };
    sources: Array<string>;
}

const URL = "https://femboy.fan";
const log = getLogger("FemboyFans");

function headers(): Record<string, string> {
    const { user, apiKey } = Config.femboyFans;
    return { "User-Agent": Config.userAgent, ...(user && apiKey ? { Authorization: `Basic ${Buffer.from(`${user}:${apiKey}`).toString("base64")}` } : {}) };
}

async function get<T>(path: string, init?: RequestInit): Promise<T | null> {
    const res = await fetch(`${URL}${path}`, { ...init, headers: headers() });
    if (res.status === 404) return null;
    if (!res.ok) {
        log.error(`Unexpected ${res.status} ${res.statusText} on ${path}:`, await res.text());
        return null;
    }
    return res.json() as Promise<T>;
}

export async function getPost(id: number): Promise<FemboyFansPost | null> {
    return get<FemboyFansPost>(`/posts/${id}.json`);
}

export async function getPostByMD5(md5: string): Promise<FemboyFansPost | null> {
    return (await get<Array<FemboyFansPost>>(`/posts.json?md5=${md5}`))?.[0] ?? null;
}

export async function queryIQDB(image: Uint8Array, similarity: number): Promise<{ post_id: number; score: number } | null> {
    const body = new FormData();
    body.append("file", new Blob([image], { type: "image/png" }), "image.png");
    const results = await get<Array<{ post_id: number; score: number }>>(`/posts/iqdb.json?search[score_cutoff]=${similarity}`, { method: "POST", body });
    return results?.toSorted((a, b) => b.score - a.score)[0] ?? null;
}
