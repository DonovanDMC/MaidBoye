export interface MsOptions {
    ms?: boolean;
    seconds?: boolean;
    shortMS?: boolean;
    words?: boolean;
}

// a year is 365.04 days and a month 30.42, the same as before
const UNITS = [
    ["year", "y", 31_540_000_000n],
    ["month", "mn", 2_628_000_000n],
    ["day", "d", 86_400_000n],
    ["hour", "h", 3_600_000n],
    ["minute", "m", 60_000n],
    ["second", "s", 1000n],
] as const;

export function ms(time: number | bigint, { ms: showMS = false, seconds = true, shortMS = true, words = false }: MsOptions = {}): string {
    let left = typeof time === "bigint" ? time : BigInt(Math.floor(time));
    if (left < 0n) throw new TypeError("Negative time provided.");
    if (left === 0n) return words ? "0 seconds" : "0s";

    const parts: Array<[name: string, short: string, value: bigint]> = [];
    for (const [name, short, size] of UNITS) {
        parts.push([name, short, left / size]);
        left %= size;
    }
    const millis = left;
    const secs = parts.at(-1)![2];
    const bigger = parts.slice(0, -1).some(([, , value]) => value > 0n);
    if (!showMS && !bigger && secs === 0n) return words ? "less than one second" : "none";
    if (!seconds && !bigger) return words ? "less than one minute" : "none";

    const str: Array<string> = [];
    for (const [name, short, value] of parts) {
        if (value === 0n || (name === "second" && !seconds)) continue;
        str.push(words ? `${value} ${name}${value === 1n ? "" : "s"}` : `${value}${short}`);
    }
    if (showMS && millis > 0n) str.push(words && !shortMS ? `${millis} millisecond${millis === 1n ? "" : "s"}` : `${millis}ms`);
    if (words && str.length > 1) str[str.length - 1] = `and ${str.at(-1)!}`;
    return str.join(" ");
}

export function secondsToHMS(sec: number): string {
    const hours = Math.floor(sec / 3600), minutes = Math.floor((sec % 3600) / 60), seconds = Math.floor(sec % 60);
    return [hours, minutes, seconds].map(n => n.toString().padStart(2, "0")).join(":");
}

export function dateToReadable(date: Date | number | string): string {
    const d = date instanceof Date ? date : new Date(date);
    const pad = (n: number): string => n.toString().padStart(2, "0");
    return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function now(): bigint {
    return process.hrtime.bigint();
}

export function elapsed(start: bigint, end = now(), decimals = 3): string {
    const ns = Number(end - start);
    if (ns < 1000) return `${ns}ns`;
    if (ns < 1e6) return `${Number((ns / 1000).toFixed(decimals))}µs`;
    if (ns < 1e9) return `${Number((ns / 1e6).toFixed(decimals))}ms`;
    return ms(ns / 1e6, { words: true, seconds: true, ms: true });
}
