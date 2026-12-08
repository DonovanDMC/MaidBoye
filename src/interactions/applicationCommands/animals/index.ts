import Category from "../../../util/cmd/Category.ts";
import { emojis } from "../../../util/Constants.ts";
import { genericImageCommand } from "../../../util/Images.ts";

export default new Category("animals", import.meta.url)
    .setEmojis(emojis.default.animals)
    .addGenericCommands(genericImageCommand, [
        "birb",
        "bunny",
        "cat",
        "dikdik",
        "dog",
        "duck",
        "fox",
        "koala",
        "otter",
        "owl",
        "panda",
        "snek",
        "turtle",
        "wah",
        "wolf",
    ]);
