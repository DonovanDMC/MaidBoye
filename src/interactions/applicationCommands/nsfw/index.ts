import Category from "../../../util/cmd/Category.ts";
import { emojis } from "../../../util/Constants.ts";
import { genericImageCommand } from "../../../util/Images.ts";

export default new Category("nsfw", import.meta.url)
    .setEmojis(emojis.default.nsfw)
    .addGenericCommands(genericImageCommand, ["bulge", "fursuitbutt"], cmd => cmd.setRestrictions("nsfw"));
