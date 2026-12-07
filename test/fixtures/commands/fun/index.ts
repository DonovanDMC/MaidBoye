import Category from "../../../../src/util/cmd/Category.ts";
import Command from "../../../../src/util/cmd/Command.ts";

export default new Category("fun", import.meta.url)
    .setDisplayName("Fun")
    .addGenericCommands((file, name) => new Command(file, name), {
        fox: "Get an image of a fox!",
        bulge: cmd => cmd.setDescription("Bolgy wolgy uwu").setRestrictions("nsfw"),
    });
