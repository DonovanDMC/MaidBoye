import { ApplicationCommandOptionTypes } from "oceanic.js";

import { ModLogType } from "../../../db/Models/ModLog.ts";
import Redis from "../../../db/Redis.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { deserialize, everyone, isLockable, partlyLocked, setEveryone, unlocked } from "../../../util/Locks.ts";
import { createModLogEntry } from "../../../util/ModLog.ts";
import { plural, truncateWords } from "../../../util/Strings.ts";

import { errorList } from "./lockdown.ts";

export default new Command(import.meta.url, "unlockdown")
    .setDescription("Undo a lockdown")
    .setPermissions("user", "KICK_MEMBERS", "MANAGE_GUILD")
    .setPermissions("bot", "MANAGE_CHANNELS")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "reason").setDescription("The reason for unlocking the server").setMinMax(1, 500))
    .setOptionsParser(interaction => ({ reason: truncateWords(interaction.data.options.getString("reason") ?? "None Provided", 500) }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setGuildLookup(true)
    .setExecutor(async function (interaction, { reason }, gConfig) {
        const saved = await Redis.get(`lockdown:${interaction.guildID}`);
        if (saved === null) {
            await interaction.reply({ content: "H-hey! This server hasn't been locked down.." });
            return;
        }
        const errors: Array<Error> = [];
        let changes = 0;
        for (const [id, allow, deny] of JSON.parse(saved) as Array<[string, string, string]>) {
            const channel = interaction.guild.channels.get(id);
            if (!channel || !isLockable(channel)) continue;
            const current = everyone(channel);
            if (!partlyLocked(current)) continue;
            try {
                await setEveryone(channel, unlocked(current, deserialize([allow, deny])), `Unlockdown: ${interaction.user.tag} (${interaction.user.id}) -> ${reason}`);
                changes++;
            } catch (err) {
                errors.push(err as Error);
            }
        }
        await Redis.del(`lockdown:${interaction.guildID}`);
        if (changes === 0 && errors.length === 0) {
            await interaction.reply({ content: "No channels were unlocked" });
            return;
        }
        const { caseID } = await createModLogEntry(this, { type: ModLogType.UNLOCKDOWN, guild: interaction.guild, gConfig, blame: interaction.member, reason });
        await interaction.reply({ content: `**${changes}** ${plural("channel", changes)} ${changes === 1 ? "has" : "have"} been unlocked (case #${caseID})${errorList("unlocking", errors)}` });
    });
