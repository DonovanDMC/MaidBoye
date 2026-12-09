// makes the invite link state for a new bot list, so invites from it are counted under its name
// `bun scripts/botlist.ts <source> [client id]`, like `bun scripts/botlist.ts top.gg`. it's added to doc/botlist-states.md, and an existing one is shown instead of made again
import { discordInviteURL, Links } from "../src/util/Constants.ts";

// prod's, since the .env here is usually the beta bot's
const PROD_CLIENT_ID = "879918811791388705";

// what /links/invite/done accepts, see inviteSource in src/api/routes/links.tsx
const SOURCE = /^[\w.-]{1,50}$/;
const FILE = `${import.meta.dir}/../doc/botlist-states.md`;
const HEADERS = ["Source", "Encoded"] as const;

interface Entry { encoded: string; source: string }

const [source, clientID = PROD_CLIENT_ID] = process.argv.slice(2);
if (source === undefined || !SOURCE.test(source) || !/^\d{15,21}$/.test(clientID)) {
    console.error("Usage: bun scripts/botlist.ts <source> [client id], the source using only letters, numbers, _ . and -, up to 50 long");
    process.exit(1);
}

// the names it's been given aren't always the source, so it's read from the encoded value
function parse(text: string): Array<Entry> {
    return text.split("\n")
        .map(line => line.split("|").map(cell => cell.trim()))
        .filter(cells => cells.length === 4 && /^[\w-]+$/.test(cells[2]!) && cells[2] !== HEADERS[1])
        .map(([, name, encoded]) => ({ source: name!, encoded: encoded! }));
}

const decode = (encoded: string): string | undefined => (JSON.parse(Buffer.from(encoded, "base64").toString()) as { s?: string }).s;

// centered, with the extra space on the left, like it's always been
function render(entries: Array<Entry>): string {
    const widths = HEADERS.map((header, i) => Math.max(header.length, ...entries.map(entry => (i === 0 ? entry.source : entry.encoded).length)) + 2);
    const cell = (text: string, width: number): string => {
        const space = width - text.length, left = Math.ceil(space / 2);
        return `${" ".repeat(left)}${text}${" ".repeat(space - left)}`;
    };
    const row = (cells: Array<string>): string => `|${cells.map((text, i) => cell(text, widths[i]!)).join("|")}|`;
    return [row([...HEADERS]), `|${widths.map(width => `:${"-".repeat(width - 2)}:`).join("|")}|`, ...entries.map(entry => row([entry.source, entry.encoded]))].join("\n") + "\n";
}

const file = Bun.file(FILE);
const entries = await file.exists() ? parse(await file.text()) : [];
let entry = entries.find(existing => decode(existing.encoded) === source);
if (entry) console.log(`${source} already has one:`);
else {
    // base64url, so it can go in a link as it is
    entry = { source, encoded: Buffer.from(JSON.stringify({ d: Date.now(), s: source })).toString("base64url") };
    entries.push(entry);
    await Bun.write(FILE, render(entries));
    console.log(`Added ${source} to doc/botlist-states.md:`);
}
console.log(`Encoded: ${entry.encoded}`);
console.log(`Invite:  ${Links.invite}?state=${entry.encoded}`);
// for lists that only take a discord link. it still comes back through ours, so it's counted the same
console.log(`Raw:     ${discordInviteURL(clientID, entry.encoded)}`);
