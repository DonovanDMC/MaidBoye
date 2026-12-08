import Category from "../../../../src/util/cmd/Category.ts";
import Command from "../../../../src/util/cmd/Command.ts";

export default new Category("fun", import.meta.url)
    .addGenericCommands((file, name) => new Command(file, name), ["fox"])
    .addGenericCommands((file, name) => new Command(file, name), ["bulge"], cmd => cmd.setRestrictions("nsfw"));
