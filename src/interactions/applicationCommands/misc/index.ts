import Category from "../../../util/cmd/Category.ts";
import { emojis } from "../../../util/Constants.ts";

export default new Category("miscellaneous", import.meta.url)
    .setDisplayName("Miscellaneous", emojis.default.misc)
    .setDescription("Some miscellaneous things I have");
