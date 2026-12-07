import Category from "../../../util/cmd/Category.ts";
import { emojis } from "../../../util/Constants.ts";
import { genericImageCommand } from "../../../util/Images.ts";

export default new Category("nsfw", import.meta.url)
    .setDisplayName("NSFW", emojis.default.nsfw)
    .setDescription("Th-the things your parents warned you about.. nwn")
    .addGenericCommands(genericImageCommand, {
        bulge: cmd => cmd.setDescription("Bolgy wolgy uwu").setRestrictions("nsfw"),
        fursuitbutt: cmd => cmd.setDescription("Get an image of a fursuit butt 👀").setRestrictions("nsfw"),
    });
