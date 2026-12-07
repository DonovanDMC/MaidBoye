import Category from "../../../util/cmd/Category.ts";
import { emojis } from "../../../util/Constants.ts";

export default new Category("fun", import.meta.url)
    .setDisplayName("Fun", emojis.default.fun)
    .setDescription("Some fun stuff for you and your friends");
