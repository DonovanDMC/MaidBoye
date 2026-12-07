import Config from "../../config/Config.ts";

export interface FluxpointImage {
    color?: string;
    height: number;
    round?: number;
    type: "bitmap" | "url";
    url?: string;
    width: number;
    x: number;
    y: number;
}

export async function fluxpointGen(base: FluxpointImage, images: Array<FluxpointImage>, output: "png" | "jpg" | "webp" = "png"): Promise<Buffer> {
    const res = await fetch("https://api.fluxpoint.dev/gen/custom", {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": Config.userAgent, "Authorization": Config.fluxpointAPIKey ?? "" },
        body: JSON.stringify({ base, images, texts: [], output }),
    });
    if (!res.ok || res.headers.get("content-type")?.includes("json")) throw new Error(`Fluxpoint failed with ${res.status}: ${await res.text()}`);
    return Buffer.from(await res.arrayBuffer());
}
