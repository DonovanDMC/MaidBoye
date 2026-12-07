import { Client } from "oceanic.js";

import Config from "../src/config/Config.ts";

interface Tree { [key: string]: string | Tree }
interface Custom { animated: boolean; id: string; name: string }

const file = new URL("../src/util/emojis.json", import.meta.url);
const dryRun = process.argv.includes("--dry-run");
const tree = await Bun.file(file).json() as Tree;
// lenient, since a couple were saved without their brackets
const CUSTOM = /^<?(a?):?(\w+):(\d+)>?$/;

const found = new Map<string, Custom>();
function collect(node: Tree): void {
    for (const value of Object.values(node)) {
        if (typeof value !== "string") {
            collect(value);
            continue;
        }
        const match = CUSTOM.exec(value);
        if (match) found.set(match[2]!, { animated: match[1] === "a", name: match[2]!, id: match[3]! });
    }
}
collect(tree);

const client = new Client({ auth: `Bot ${Config.client.token}` });
const { id: appID, name: appName } = await client.rest.applications.getCurrent();
const existing = new Map((await client.rest.applications.getEmojis(appID)).items.map(emoji => [emoji.name, emoji]));
console.log(`${appName} (${appID}): ${found.size} custom emojis, ${existing.size} application emojis already`);

const ids = new Map<string, string>();
for (const emoji of found.values()) {
    const current = existing.get(emoji.name);
    if (current) {
        ids.set(emoji.name, current.id);
        continue;
    }
    const url = `https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? "gif" : "png"}`;
    if (dryRun) {
        console.log(`would upload ${emoji.name} from ${url}`);
        continue;
    }
    const res = await fetch(url);
    if (!res.ok) {
        console.error(`couldn't download ${emoji.name} (${url}): ${res.status}`);
        continue;
    }
    const created = await client.rest.applications.createEmoji(appID, { name: emoji.name, image: Buffer.from(await res.arrayBuffer()) });
    ids.set(emoji.name, created.id);
    console.log(`uploaded ${emoji.name} (${created.id})`);
}

function rewrite(node: Tree): Tree {
    return Object.fromEntries<string | Tree>(Object.entries(node).map(([key, value]) => {
        if (typeof value !== "string") return [key, rewrite(value)] as const;
        const match = CUSTOM.exec(value);
        const id = match ? ids.get(match[2]!) : undefined;
        return [key, match && id ? `<${match[1]}:${match[2]}:${id}>` : value];
    }));
}

if (dryRun) {
    console.log("dry run, nothing changed");
} else {
    await Bun.write(file, `${JSON.stringify(rewrite(tree), null, 2)}\n`);
    console.log(`updated ${ids.size} of ${found.size} in src/util/emojis.json`);
}
