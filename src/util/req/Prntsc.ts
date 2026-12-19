import Config from "../../config/Config.ts";
import { debug } from "../Logger.ts";

const CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";
// discord's upload limit for bots without boosts is 10MB
const MAX_SIZE = 10 * 1024 * 1024;

export interface PrntscImage { file: Buffer; link: string; name: string }

// imgur's "removed" image, which deleted images redirect to
const IMGUR_REMOVED = "9b5936f4006146e4e1e9025b474c02863c0b5614132ad40db4b925a10e8bfbb9";

// imgur blocks tails' addresses and prnt.sc's image host blocks cloudflare workers, so only imgur goes through the proxy
async function getImage(url: string): Promise<{ file: Buffer; type: string } | null> {
    const viaProxy = new URL(url).hostname === "i.imgur.com" && Config.proxyAuth !== null;
    const res = await (viaProxy
        ? fetch(`https://proxy.yiff.rocks/get?url=${encodeURIComponent(url)}`, { headers: { "User-Agent": Config.userAgent, "Authorization": Config.proxyAuth! } })
        : fetch(url, { headers: { "User-Agent": Config.userAgent }, redirect: "manual" })).catch(() => null);
    // drop parameters like "; charset=binary", they'd end up in the file name
    const type = (res?.headers.get("content-type") ?? "").split(";")[0]!.trim();
    if (res?.status !== 200 || !type.startsWith("image/") || Number(res.headers.get("content-length") ?? 0) > MAX_SIZE) {
        debug("prntsc", `Skipping ${url}${viaProxy ? " (proxied)" : ""}, got ${res?.status ?? "an error"}`);
        await res?.body?.cancel();
        return null;
    }
    const file = Buffer.from(await res.arrayBuffer());
    // the proxy follows redirects, so a deleted imgur image comes back as removed.png
    // discord rejects empty attachments with "Attachment data not found"
    if (file.length === 0 || file.length > MAX_SIZE || new Bun.CryptoHasher("sha256").update(file).digest("hex") === IMGUR_REMOVED) return null;
    return { file, type };
}

async function getImageURL(code: string): Promise<string | null> {
    const found: { src: string | null } = { src: null };
    const res = await fetch(`https://prnt.sc/${code}`, { headers: { "User-Agent": Config.userAgent } });
    await new HTMLRewriter().on("img#screenshot-image", { element(el): void {
        found.src = el.getAttribute("src");
    } }).transform(res).text();
    const { src } = found;
    if (src === null) return null;
    const url = src.startsWith("//") ? `https:${src}` : src;
    // placeholders like "screenshot removed" come from prnt.sc's own static host
    return new URL(url).hostname === "st.prntscr.com" ? null : url;
}

export async function prntsc(attempts = 20): Promise<PrntscImage | null> {
    for (let i = 0; i < attempts; i++) {
        const code = Array.from({ length: 6 }, () => CHARS[Math.floor(Math.random() * CHARS.length)]).join("");
        const url = await getImageURL(code).catch(() => null);
        if (url === null) continue;
        const image = await getImage(url);
        if (image === null) continue;
        const { file, type } = image;
        return { file, link: `https://prnt.sc/${code}`, name: `prntsc.${type.slice("image/".length).replace("jpeg", "jpg")}` };
    }
    return null;
}
