// turns the item art in src/assets/items into 128px emojis in src/assets/emojis, named Item<Name>.png
// edit the art there and run `bun scripts/items.ts`, the bot uploads the new emojis when it starts
import { readdir } from "node:fs/promises";

import { createCanvas, loadImage } from "@napi-rs/canvas";

const SIZE = 128, PADDING = 4;
const from = new URL("../src/assets/items/", import.meta.url), to = new URL("../src/assets/emojis/", import.meta.url);

for (const file of await readdir(from)) {
    if (!file.endsWith(".png")) continue;
    let image = await loadImage(Buffer.from(await Bun.file(new URL(file, from)).arrayBuffer()));
    const fit = SIZE - PADDING * 2;
    // halved a step at a time, one big jump down looks jagged
    while (Math.max(image.width, image.height) / 2 >= fit) {
        const step = createCanvas(Math.round(image.width / 2), Math.round(image.height / 2)), stepCtx = step.getContext("2d");
        stepCtx.imageSmoothingQuality = "high";
        stepCtx.drawImage(image, 0, 0, step.width, step.height);
        image = await loadImage(await step.encode("png"));
    }
    const canvas = createCanvas(SIZE, SIZE), ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    const scale = fit / Math.max(image.width, image.height), w = image.width * scale, h = image.height * scale;
    ctx.drawImage(image, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
    await Bun.write(new URL(`Item${file}`, to), await canvas.encode("png"));
    console.log(`Item${file}`);
}
