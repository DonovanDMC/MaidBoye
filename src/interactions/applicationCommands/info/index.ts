import Category from "../../../util/cmd/Category.ts";
import { emojis } from "../../../util/Constants.ts";

export default new Category("information", import.meta.url)
    .setEmojis(emojis.default.info);
