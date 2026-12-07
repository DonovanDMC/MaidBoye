import Category from "../../../util/cmd/Category.ts";
import { emojis } from "../../../util/Constants.ts";

export default new Category("util", import.meta.url)
    .setDisplayName("Utility", emojis.default.utility)
    .setDescription("Some utilities for your server");
