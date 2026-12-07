import Base91 from "./Base91.ts";
import { getLogger } from "./Logger.ts";

// ids have a version ("1-"), so the encoding can change. buttons on messages already sent still need the old versions to decode
export function decode(data: string): string {
    if (data.charAt(1) !== "-") {
        return Buffer.from(data, "base64url").toString("ascii");
    }
    if (data.startsWith("1")) return Base91.decode(data.slice(2));
    getLogger("TextEncoding").warn("Unknown encoding version: %d (%s)", Number(data.charAt(0)), data);
    return Buffer.from(data, "base64url").toString("ascii");
}

// base91 gives about 10% more space than base64
export function encode(data: string): string {
    return `1-${Base91.encode(data)}`;
}
