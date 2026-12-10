import { createHmac, timingSafeEqual } from "node:crypto";

const ID = /^\d{15,21}$/;

export function safeEqual(a: string, b: string): boolean {
    const bufA = Buffer.from(a), bufB = Buffer.from(b);
    return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

/** For the lists that send our secret back in the authorization header */
export const authorized = (headers: Headers, secret: string): boolean => safeEqual(headers.get("authorization") ?? "", secret);

/** "t=<seconds>,v1=<hex hmac of `t.body`>", top.gg's format, which bumped.gg and discordplace.com use too. old ones are refused */
export function verifySignature(header: string, rawBody: string, secret: string, now = Date.now()): boolean {
    const parts = Object.fromEntries(header.split(",").map(part => part.split("=", 2) as [string, string]));
    const timestamp = Number(parts.t);
    if (!Number.isInteger(timestamp) || parts.v1 === undefined) return false;
    if (Math.abs(now / 1000 - timestamp) > 300) return false;
    const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
    return safeEqual(expected, parts.v1.toLowerCase());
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

/** A json object, or null for anything else */
export function readJSON(raw: string): Record<string, unknown> | null {
    try {
        const data = JSON.parse(raw) as unknown;
        return typeof data === "object" && data !== null && !Array.isArray(data) ? data as Record<string, unknown> : null;
    } catch {
        return null;
    }
}

/** A user id, from a string or a number */
export function readUser(value: unknown): string | null {
    const user = typeof value === "string" ? value : (typeof value === "number" ? String(value) : null);
    return user !== null && ID.test(user) ? user : null;
}
