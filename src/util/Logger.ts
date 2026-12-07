import { createWriteStream, type WriteStream } from "node:fs";
import { access, constants, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { format } from "node:util";

import Debug, { setRootNamespace } from "@yiffy/debug";

import Config from "../config/Config.ts";

setRootNamespace("maidboye");

export interface Log {
    debug(...args: Array<unknown>): void;
    error(...args: Array<unknown>): void;
    info(...args: Array<unknown>): void;
    warn(...args: Array<unknown>): void;
}

export function debug(namespace: string, formatter: unknown, ...args: Array<unknown>): void {
    if (Config.debugLogging) Debug(namespace, formatter, ...args);
}

export function getLogger(name: string): Log {
    return {
        debug: (...args): void => { debug(name, format(...args)); },
        info: (...args): void => { process.stdout.write(`[${name}] ${format(...args)}\n`); },
        warn: (...args): void => { process.stderr.write(`[${name}] ${format(...args)}\n`); },
        error: (...args): void => { process.stderr.write(`[${name}] ${format(...args)}\n`); },
    };
}

class DailyLog {
    #day = "";
    #dir: string;
    #stream: WriteStream | null = null;
    constructor(dir: string) {
        this.#dir = dir;
    }

    write(line: string): void {
        const day = new Date().toISOString().slice(0, 10);
        if (this.#stream === null || day !== this.#day) {
            this.#stream?.end();
            this.#day = day;
            this.#stream = createWriteStream(join(this.#dir, `${day}.log`), { flags: "a" });
            this.#stream.on("error", () => {});
        }
        this.#stream.write(line);
    }
}

function tee(stream: NodeJS.WriteStream, log: DailyLog): void {
    const write = stream.write.bind(stream);
    let partial = "";
    stream.write = (chunk: string | Uint8Array, ...rest: Array<never>): boolean => {
        const lines = (partial + (typeof chunk === "string" ? chunk : Buffer.from(chunk).toString())).split("\n");
        partial = lines.pop()!;
        for (const line of lines) log.write(`[${new Date().toISOString()}] ${Bun.stripANSI(line)}\n`);
        return write(chunk, ...rest);
    };
}

export async function startLogging(): Promise<void> {
    try {
        await mkdir(Config.logsDir, { recursive: true });
        await access(Config.logsDir, constants.W_OK);
    } catch (err) {
        console.error(`can't write to ${Config.logsDir}, not logging to files: ${String(err)}`);
        return;
    }
    const log = new DailyLog(Config.logsDir);
    tee(process.stdout, log);
    tee(process.stderr, log);
}
