import { createHash } from "node:crypto";
import { readdir } from "node:fs/promises";

import Config from "../config/Config.ts";
import Redis from "../db/Redis.ts";

import { Icons } from "./Constants.ts";
import { emojis, resolveEmojis } from "./Emojis.ts";
import { getLogger } from "./Logger.ts";

import type MaidBoye from "../Client.ts";

const DIR = new URL("../assets/emojis/", import.meta.url);
const log = getLogger("Emojis");

/**
 * Uploads the emojis in assets/emojis to the app, and fills in their ids.
 * Each one's hash is kept per app, so changed files get uploaded again and removed ones are deleted.
 */
export async function syncEmojis(client: MaidBoye): Promise<void> {
    const { id: app } = await client.rest.applications.getCurrent();
    const key = `emojis:${app}`;
    const tracked = await Redis.hgetall(key);
    const existing = new Map((await client.rest.applications.getEmojis(app)).items.map(emoji => [emoji.name, emoji]));
    const mentions = new Map<string, string>();

    for (const file of await readdir(DIR)) {
        const match = /^(\w{2,32})\.(png|gif)$/.exec(file);
        if (match === null) continue;
        const name = match[1]!, ext = match[2]!;
        const image = Buffer.from(await Bun.file(new URL(file, DIR)).arrayBuffer());
        const hash = createHash("sha256").update(image).digest("hex");
        let emoji = existing.get(name);
        existing.delete(name);
        // ones that were on the app before being tracked are kept as they are
        if (emoji !== undefined && tracked[name] !== undefined && tracked[name] !== hash) {
            await client.rest.applications.deleteEmoji(app, emoji.id);
            emoji = undefined;
        }
        if (emoji === undefined) {
            emoji = await client.rest.applications.createEmoji(app, { name, image });
            log.info(`Uploaded ${name} (${emoji.id})`);
        }
        if (tracked[name] !== hash) await Redis.hset(key, { [name]: hash });
        mentions.set(name, `<${ext === "gif" ? "a" : ""}:${name}:${emoji.id}>`);
    }

    // only ones uploaded from here are removed, anything added by hand stays
    for (const name of Object.keys(tracked)) {
        if (mentions.has(name)) continue;
        const emoji = existing.get(name);
        if (emoji !== undefined) {
            await client.rest.applications.deleteEmoji(app, emoji.id);
            log.info(`Deleted ${name}, its file is gone`);
        }
        await Redis.hdel(key, name);
    }

    const missing = resolveEmojis(mentions);
    if (missing.length !== 0) log.warn(`No file for ${[...new Set(missing)].join(", ")}`);
    const beta = /:(\d+)>$/.exec(emojis.maid.beta)?.[1];
    if (Config.development && beta !== undefined) Icons.bot = `https://cdn.discordapp.com/emojis/${beta}.png`;
}
