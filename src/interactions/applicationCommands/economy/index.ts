import Category from "../../../util/cmd/Category.ts";
import { emojis } from "../../../util/Constants.ts";

export default new Category("economy", import.meta.url)
    .setEmojis(emojis.default.coin, emojis.economy.coin);
