import Category from "../../../util/cmd/Category.ts";
import { emojis } from "../../../util/Constants.ts";

export default new Category("information", import.meta.url)
    .setDisplayName("Information", emojis.default.info)
    .setDescription("Get some information..");
