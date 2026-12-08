import { createCanvas, loadImage } from "@napi-rs/canvas";
import { expect, test } from "bun:test";

import { calcLevel } from "../src/util/Leveling.ts";
import { createRankCard } from "../src/util/RankCard.ts";

import type { User } from "oceanic.js";

const SNAPSHOT = new URL("fixtures/rank-card.png", import.meta.url).pathname;

function square(color: string, size: number): string {
    const canvas = createCanvas(size, size), ctx = canvas.getContext("2d");
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, size, size);
    return `data:image/png;base64,${canvas.toBuffer("image/png").toString("base64")}`;
}

async function pixels(png: Buffer | Uint8Array): Promise<Uint8ClampedArray> {
    const image = await loadImage(Buffer.from(png));
    const canvas = createCanvas(image.width, image.height), ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0);
    return ctx.getImageData(0, 0, image.width, image.height).data;
}

// set UPDATE_SNAPSHOTS=1 to save a new one after changing the card on purpose
test("the rank card matches its snapshot", async () => {
    const avatar = square("#3BA55C", 256), banner = square("#5865F2", 512);
    const user = {
        id: "1",
        username: "someone",
        globalName: "Someone",
        publicFlags: 0,
        accentColor: null,
        avatarURL: () => avatar,
        bannerURL: () => banner,
    } as unknown as User;
    const card = await createRankCard({ rank: 3, total: 120, user, xp: calcLevel(12_345) });
    if (process.env.UPDATE_SNAPSHOTS === "1" || !await Bun.file(SNAPSHOT).exists()) await Bun.write(SNAPSHOT, card);

    const [now, before] = await Promise.all([pixels(card), pixels(await Bun.file(SNAPSHOT).bytes())]);
    expect(now.length).toBe(before.length);
    // text renders slightly differently between machines, so a few pixels are let through
    let different = 0;
    for (let i = 0; i < now.length; i += 4) {
        if (Math.abs(now[i]! - before[i]!) + Math.abs(now[i + 1]! - before[i + 1]!) + Math.abs(now[i + 2]! - before[i + 2]!) > 48) different++;
    }
    expect(different / (now.length / 4)).toBeLessThan(0.01);
});

test("cosmetics change the background and the bar", async () => {
    const user = { id: "1", username: "someone", globalName: "Someone", publicFlags: 0, accentColor: null, avatarURL: () => null, bannerURL: () => null } as unknown as User;
    const options = { rank: 3, total: 120, user, xp: calcLevel(12_345) };
    const [plain, styled] = await Promise.all([createRankCard(options), createRankCard({ ...options, accent: ["#FF0000", "#00FF00"], background: ["#FFFFFF"] })]);
    const [a, b] = await Promise.all([pixels(plain), pixels(styled)]);
    // a corner of the background, and the start of the bar
    const at = (data: Uint8ClampedArray, x: number, y: number): Array<number> => [...data.slice((y * 900 + x) * 4, (y * 900 + x) * 4 + 3)];
    expect(at(a, 450, 8)).not.toEqual(at(b, 450, 8));
    expect(at(b, 450, 8)).toEqual([255, 255, 255]);
    expect(at(b, 255, 220)[0]).toBeGreaterThan(200);
});
