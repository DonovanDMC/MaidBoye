import Category from "../../../util/cmd/Category.ts";
import { emojis } from "../../../util/Constants.ts";

export default new Category("miscellaneous", import.meta.url)
    .setEmojis(emojis.default.misc);
