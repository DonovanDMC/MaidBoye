import Config from "../../config/Config.ts";
import { getLogger } from "../Logger.ts";

import { limited } from "./RateLimit.ts";

export interface SauceNAOResult {
    data: { ext_urls?: Array<string> };
    // saucenao sends it as a string
    header: { similarity: string };
}

const log = getLogger("SauceNAO");

export async function sauceNAO(url: string, dbs: Array<number>): Promise<Array<SauceNAOResult> | "RateLimited" | null> {
    if (Config.saucenaoAPIKey === null) return null;
    const query = new URLSearchParams({ output_type: "2", numres: "4", url, api_key: Config.saucenaoAPIKey });
    for (const db of dbs) query.append("dbs[]", String(db));
    try {
        const res = await limited("saucenao.com", async () => fetch(`https://saucenao.com/search.php?${query.toString()}`, { headers: { "User-Agent": Config.userAgent } }));
        if (res.status === 429) return "RateLimited";
        const { header, results } = await res.json() as { header: { message?: string }; results?: Array<SauceNAOResult> };
        // failures still come back as 200
        if (header.message !== undefined && results === undefined) {
            log.error(`${res.status} ${res.statusText}: ${header.message}`);
            return null;
        }
        return results ?? [];
    } catch (err) {
        log.error("Request failed:", err);
        return null;
    }
}
