import { expect, test } from "bun:test";
import { ApplicationCommandOptionTypes, ApplicationCommandTypes, InteractionContextTypes } from "oceanic.js";

import Command from "../src/util/cmd/Command.ts";
import CommandHandler from "../src/util/cmd/CommandHandler.ts";

test("commands are loaded from their category folders", async () => {
    await CommandHandler.load(new URL("fixtures/commands", import.meta.url).pathname);
    expect(CommandHandler.categories.map(cat => cat.name)).toEqual(["fun"]);
    expect(CommandHandler.all.map(cmd => `${cmd instanceof Command ? "CHAT_INPUT" : ApplicationCommandTypes[cmd.type as ApplicationCommandTypes]}:${cmd.name}`).sort())
        .toEqual(["CHAT_INPUT:bulge", "CHAT_INPUT:fox", "CHAT_INPUT:hug", "USER:hug"]);
    // a user command can share a name with a slash command
    expect(CommandHandler.getCommand(ApplicationCommandTypes.USER, "hug")?.category).toBe("fun");

    expect(CommandHandler.getCommand(ApplicationCommandTypes.CHAT_INPUT, "hug")?.toJSON()).toEqual({
        contexts: [InteractionContextTypes.GUILD],
        defaultMemberPermissions: "2048",
        description: "Hug someone",
        descriptionLocalizations: {},
        name: "hug",
        nameLocalizations: {},
        nsfw: false,
        options: [{ type: ApplicationCommandOptionTypes.USER, name: "user", description: "Who to hug", required: true }],
        type: ApplicationCommandTypes.CHAT_INPUT,
    });
    expect(CommandHandler.getCommand(ApplicationCommandTypes.CHAT_INPUT, "bulge")?.toJSON()).toMatchObject({ nsfw: true, contexts: [InteractionContextTypes.GUILD, InteractionContextTypes.BOT_DM] });
    expect(CommandHandler.getCommand(ApplicationCommandTypes.USER, "hug")?.toJSON()).toMatchObject({ type: ApplicationCommandTypes.USER, name: "hug" });
});
