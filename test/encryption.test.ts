import { expect, test } from "bun:test";

// the vector below was made with these
process.env.MAIDBOYE_ENCRYPTION_KEY = "test-key";
process.env.MAIDBOYE_ENCRYPTION_SALT = "test-salt";
const { CURRENT_VERSION, decrypt, encrypt, getVersion } = await import("../src/util/Encryption.ts");

// made by the old bot's EncryptionHandler with the same key and salt
const V1 = "07070707070707070707070707070707:7f169ef14d4ac8db58446d76ae9147a5372eeb1e5d45f7179c8b20964546fcbc";

test("the old bot's data still decrypts", () => {
    expect(getVersion(V1)).toBe(1);
    expect(decrypt(V1)).toBe("{\"content\":\"old snipe ✨\"}");
});

test("new data uses the current version and round trips", () => {
    const text = "{\"content\":\"new snipe ✨\"}";
    const encrypted = encrypt(text);
    expect(getVersion(encrypted)).toBe(CURRENT_VERSION);
    expect(encrypted.startsWith("v2:")).toBe(true);
    expect(decrypt(encrypted)).toBe(text);
    expect(encrypt(text)).not.toBe(encrypted);
    expect(decrypt(encrypt(""))).toBe("");
});

test("changed data fails", () => {
    const [v, iv, tag, data] = encrypt("hello there").split(":") as [string, string, string, string];
    const flip = (str: string): string => {
        const buf = Buffer.from(str, "base64url");
        buf[0]! ^= 1;
        return buf.toString("base64url");
    };
    expect(() => decrypt([v, iv, tag, flip(data)].join(":"))).toThrow();
    expect(() => decrypt([v, iv, flip(tag), data].join(":"))).toThrow();
    expect(() => decrypt([v, flip(iv), tag, data].join(":"))).toThrow();
    expect(() => decrypt([v, iv, Buffer.from(tag, "base64url").subarray(0, 4).toString("base64url"), data].join(":"))).toThrow();
    expect(() => decrypt("v9:a:b:c")).toThrow("Unknown encryption version 9");
});
