import Config from "../../config/Config.ts";

// hosts we trust to fetch from directly, anything else (like a url someone gave us) goes through the proxy worker
const DIRECT = [
    /^https?:\/\/static\d+\.e(?:621|926)\.net\//,
    /^https?:\/\/static\.femboy\.fan\//,
    /^https?:\/\/v2\.yiff\.media\//,
    /^https?:\/\/yiff\.media\/V2\//,
    /^https:\/\/media\.discordapp\.net\//,
    /^https:\/\/cdn\.discordapp\.com\//,
    /^https:\/\/(?:i|assets)\.maid\.gay\//,
];

export async function proxiedFetch(url: string, method: "GET" | "HEAD" = "GET"): Promise<Response | null> {
    if (DIRECT.some(host => host.test(url))) return fetch(url, { method, headers: { "User-Agent": Config.userAgent } });
    if (Config.proxyAuth === null) return null;
    return fetch(`https://proxy.yiff.rocks/${method.toLowerCase()}?url=${encodeURIComponent(url)}`, { method, headers: { "User-Agent": Config.userAgent, "Authorization": Config.proxyAuth } });
}

export async function readBody(response: Response, max: number): Promise<Buffer | null> {
    if (Number(response.headers.get("content-length")) > max) {
        await response.body?.cancel();
        return null;
    }
    if (response.body === null) return Buffer.alloc(0);
    // content-length can be missing or wrong, so the stream is checked too
    const chunks: Array<Uint8Array> = [];
    let size = 0;
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
        size += chunk.length;
        if (size > max) {
            await response.body.cancel().catch(() => null);
            return null;
        }
        chunks.push(chunk);
    }
    return Buffer.concat(chunks);
}
