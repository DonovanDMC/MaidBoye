// lovingly borrowed from https://www.npmjs.com/package/@x-currency/xbase91
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&()*+,./:;<=>?@[]^_`{|}~'";

function decode(data: string): string {
    const res: Array<string> = [];
    let b = 0, n = 0, v = -1;
    for (const char of data) {
        const p = alphabet.indexOf(char);
        if (p === -1) continue;
        if (v < 0) {
            v = p;
            continue;
        }
        v += p * 91;
        b |= v << n;
        n += (v & 8191) > 88 ? 13 : 14;
        do {
            res.push(String.fromCodePoint(b & 0xFF));
            b >>= 8;
            n -= 8;
        } while (n > 7);
        v = -1;
    }
    if (v > -1) res.push(String.fromCodePoint((b | v << n) & 0xFF));
    return res.join("");
}

// each character is cut down to a byte, like it always was
function encode(data: string): string {
    // by utf-16 code unit, not character
    const bytes = Uint8Array.from({ length: data.length }, (_, i) => data.codePointAt(i)!);
    let res = "", n = 0, b = 0;
    for (const byte of bytes) {
        b |= byte << n;
        n += 8;
        if (n > 13) {
            let v = b & 8191;
            if (v > 88) {
                b >>= 13;
                n -= 13;
            } else {
                v = b & 16383;
                b >>= 14;
                n -= 14;
            }
            res += alphabet.charAt(v % 91) + alphabet.charAt(Math.trunc(v / 91));
        }
    }
    if (n !== 0) {
        res += alphabet.charAt(b % 91);
        if (n > 7 || b > 90) res += alphabet.charAt(Math.trunc(b / 91));
    }
    return res;
}

export default { decode, encode };
