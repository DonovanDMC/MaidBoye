import Category from "../../../util/cmd/Category.ts";
import { emojis } from "../../../util/Constants.ts";

export default new Category("mod", import.meta.url)
    .setDisplayName("Moderation", emojis.default.mod, emojis.custom.mod)
    .setDescription("Some moderation utilities for your server");
