import Category from "../../../util/cmd/Category.ts";
import { emojis } from "../../../util/Constants.ts";

export default new Category("mod", import.meta.url)
    .setEmojis(emojis.default.mod, emojis.custom.mod);
