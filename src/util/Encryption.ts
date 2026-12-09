import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, scryptSync } from "node:crypto";

import Config from "../config/Config.ts";

// versions after the first start with v<number>:, anything without one is version 1
// 1: the old bot's, aes-256-cbc as "<iv>:<data>" in hex. only read now, snipes made with it expire within 6 hours
// 2: aes-256-gcm as "v2:<iv>:<tag>:<data>" in base64url, so changed data fails instead of decrypting to garbage
// the database has a type for each, encrypted_text_v2 for this one, so a new version needs its own
export const CURRENT_VERSION = 2;

let baseKey: Buffer | undefined;
const getBaseKey = (): Buffer => baseKey ??= scryptSync(Config.encryption.key, Config.encryption.salt, 32);
// each version gets its own key, version 1 used the scrypt key as is
const keys = new Map<number, Buffer>();
function getKey(version: number): Buffer {
    let key = keys.get(version);
    if (key === undefined) {
        key = version === 1 ? getBaseKey() : Buffer.from(hkdfSync("sha256", getBaseKey(), Buffer.alloc(0), `maidboye-encryption-v${version}`, 32));
        keys.set(version, key);
    }
    return key;
}

const GCM_IV = 12, GCM_TAG = 16;

export function encrypt(text: string): string {
    const iv = randomBytes(GCM_IV);
    const cipher = createCipheriv("aes-256-gcm", getKey(2), iv, { authTagLength: GCM_TAG });
    const data = Buffer.concat([cipher.update(text), cipher.final()]);
    return `v2:${iv.toString("base64url")}:${cipher.getAuthTag().toString("base64url")}:${data.toString("base64url")}`;
}

export function getVersion(text: string): number {
    const match = /^v(\d+):/.exec(text);
    return match ? Number(match[1]) : 1;
}

export function decrypt(text: string): string {
    const version = getVersion(text);
    switch (version) {
        case 1: {
            const [iv = "", data = ""] = text.split(":");
            const decipher = createDecipheriv("aes-256-cbc", getKey(1), Buffer.from(iv, "hex"));
            return Buffer.concat([decipher.update(Buffer.from(data, "hex")), decipher.final()]).toString();
        }
        case 2: {
            const [, iv = "", tag = "", data = ""] = text.split(":");
            const ivBuf = Buffer.from(iv, "base64url"), tagBuf = Buffer.from(tag, "base64url");
            // node accepts shorter tags, which are easier to forge
            if (ivBuf.length !== GCM_IV || tagBuf.length !== GCM_TAG) throw new Error("Invalid encrypted data");
            const decipher = createDecipheriv("aes-256-gcm", getKey(2), ivBuf, { authTagLength: GCM_TAG });
            decipher.setAuthTag(tagBuf);
            return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString();
        }
        default: {
            throw new Error(`Unknown encryption version ${version}`);
        }
    }
}
