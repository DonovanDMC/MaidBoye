export function truncateWords(str: string, limit: number, ellipses = true): string {
    if (str.length <= limit) return str;
    let result = "";
    for (const part of str.split(" ")) {
        if (result.length + part.length + (ellipses ? 6 : 0) > limit) break;
        result += `${part} `;
    }
    return `${result}${ellipses ? " (...)" : ""}`;
}

export function truncate(str: string, limit: number, ellipses = true): string {
    if (str.length <= limit) return str;
    return ellipses ? `${str.slice(0, limit - 6)} (...)` : str.slice(0, limit);
}

export function ucwords(str: string): string {
    return str.toLowerCase().replaceAll(/^(.)|\s+(.)/g, match => match.toUpperCase());
}

export function formatBytes(bytes: number | string, precision = 2): string {
    const num = Number(bytes);
    if (num >= 1e9) return `${(num / 1e9).toFixed(precision)} GB`;
    if (num >= 1e6) return `${(num / 1e6).toFixed(precision)} MB`;
    if (num >= 1e3) return `${(num / 1e3).toFixed(precision)} KB`;
    return `${num} B`;
}

export function validateURL(str: string): boolean {
    return /https?:\/\/(www\.)?[\w#%+.:=@~-]{1,256}\.[\d()A-Za-z]{1,6}\b([\w#%&()+./:=?@~-]*)/.test(str);
}

export function plural(str: string, val: ArrayLike<unknown> | number, suffix = "s"): string {
    return `${str}${(typeof val === "number" ? val : val.length) === 1 ? "" : suffix}`;
}

export function readableConstant(str: string): string {
    return ucwords(str.toLowerCase().replaceAll("_", " "));
}

// short-uuid's flickrBase58, old autoposting buttons have their entry shortened with it
const BASE58 = "123456789abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";

export function shrinkUUID(uuid: string): string {
    let num = BigInt(`0x${uuid.replaceAll("-", "")}`), out = "";
    while (num > 0n) {
        out = `${BASE58[Number(num % 58n)]}${out}`;
        num /= 58n;
    }
    return out.padStart(22, BASE58[0]);
}

export function expandUUID(str: string): string | null {
    if (/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(str)) return str.toLowerCase();
    let num = 0n;
    for (const char of str) {
        const i = BASE58.indexOf(char);
        if (i === -1) return null;
        num = num * 58n + BigInt(i);
    }
    const hex = num.toString(16);
    if (hex.length > 32) return null;
    return hex.padStart(32, "0").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}
