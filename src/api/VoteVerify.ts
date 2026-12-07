import { createHmac, timingSafeEqual } from "node:crypto";

export function safeEqual(a: string, b: string): boolean {
    const bufA = Buffer.from(a), bufB = Buffer.from(b);
    return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

export function verifyTopggSignature(header: string, rawBody: string, secret: string, now = Date.now()): boolean {
    const parts = Object.fromEntries(header.split(",").map(part => part.split("=", 2) as [string, string]));
    const timestamp = Number(parts.t);
    if (!Number.isInteger(timestamp) || parts.v1 === undefined) return false;
    if (Math.abs(now / 1000 - timestamp) > 300) return false;
    const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
    return safeEqual(expected, parts.v1);
}

export function verifyJWT(token: string, secret: string): Record<string, unknown> | null {
    const [header, payload, signature] = token.trim().split(".");
    if (header === undefined || payload === undefined || signature === undefined) return null;
    try {
        const { alg } = JSON.parse(Buffer.from(header, "base64url").toString()) as { alg?: unknown };
        // anything else could be "none", which would skip the signature
        if (alg !== "HS256") return null;
        const expected = createHmac("sha256", secret).update(`${header}.${payload}`).digest("base64url");
        if (!safeEqual(expected, signature)) return null;
        const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as unknown;
        return typeof data === "object" && data !== null ? data as Record<string, unknown> : null;
    } catch {
        return null;
    }
}
