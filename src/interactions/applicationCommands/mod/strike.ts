import { randomUUID } from "node:crypto";

import { ApplicationCommandOptionTypes } from "oceanic.js";

import Strike, { StrikeType } from "../../../db/Models/Strike.ts";
import UserConfig from "../../../db/Models/UserConfig.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { outranks } from "../../../util/Moderation.ts";
import { plural } from "../../../util/Strings.ts";

export default new Command(import.meta.url, "strike")
    .setDescription("Add a strike or several to a user")
    .setPermissions("user", "MANAGE_MESSAGES")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setDescription("The user to strike").setRequired())
    .addOption(new Command.Option(ApplicationCommandOptionTypes.INTEGER, "amount").setDescription("The amount of strikes to add to the user").setMinMax(1, 10))
    .setOptionsParser(interaction => ({
        member: interaction.data.options.getMember("user") ?? null,
        amount: interaction.data.options.getInteger("amount") ?? 1,
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setExecutor(async function (interaction, { member, amount }) {
        if (member === null) {
            await interaction.reply({ content: "H-hey! That user isn't in this server.." });
            return;
        }
        if (member.id === interaction.member.id) {
            await interaction.reply({ content: "H-hey! You can't strike yourself!" });
            return;
        }
        if (!outranks(interaction.member, member)) {
            await interaction.reply({ content: "H-hey! You can't strike people higher than you!" });
            return;
        }
        await Promise.all([UserConfig.createIfNotExists(member.id), UserConfig.createIfNotExists(interaction.member.id)]);
        await Strike.create({ id: randomUUID(), guild_id: interaction.guildID, user_id: member.id, blame_id: interaction.member.id, type: StrikeType.STRIKE, amount });
        const count = await Strike.getCountForUser(interaction.guildID, member.id);
        await interaction.reply({ allowedMentions: { users: false }, content: `Successfully added **${amount}** ${plural("strike", amount)} to ${member.mention}, they now have **${count}** ${plural("strike", count)}` });
    });
