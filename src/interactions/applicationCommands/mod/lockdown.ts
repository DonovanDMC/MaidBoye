import { ApplicationCommandOptionTypes, Permissions } from "oceanic.js";

import { ModLogType } from "../../../db/Models/ModLog.ts";
import Redis from "../../../db/Redis.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { everyone, lockableChannels, locked, serialize, setEveryone } from "../../../util/Locks.ts";
import { createModLogEntry } from "../../../util/ModLog.ts";
import { plural, truncateWords } from "../../../util/Strings.ts";

export const errorList = (verb: string, errors: Array<Error>): string => errors.length === 0 ? "" : `\n\n${errors.length} ${plural("error", errors.length)} occurred while ${verb} channels\n\n${errors.map((err, i) => `${i + 1}. \`${err.name}: ${err.message}\``).join("\n")}`;

export default new Command(import.meta.url, "lockdown")
    .setDescription("Lock all channels in the server")
    .setPermissions("user", "KICK_MEMBERS", "MANAGE_GUILD")
    .setPermissions("bot", "MANAGE_CHANNELS")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "reason").setDescription("The reason for locking the server").setMinMax(1, 500))
    .setOptionsParser(interaction => ({ reason: truncateWords(interaction.data.options.getString("reason") ?? "None Provided", 500) }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setGuildLookup(true)
    .setExecutor(async function (interaction, { reason }, gConfig) {
        if (await Redis.exists(`lockdown:${interaction.guildID}`)) {
            await interaction.reply({ content: "H-hey! This server has already been locked down.." });
            return;
        }
        const original: Array<[id: string, allow: string, deny: string]> = [];
        const errors: Array<Error> = [];
        for (const channel of lockableChannels(interaction.guild)) {
            const current = everyone(channel);
            // already can't talk there, so it's left alone, and unlockdown leaves it alone too
            if (current.deny & Permissions.SEND_MESSAGES) continue;
            try {
                await setEveryone(channel, locked(current), `Lockdown: ${interaction.user.tag} (${interaction.user.id}) -> ${reason}`);
                original.push([channel.id, ...serialize(current)]);
            } catch (err) {
                errors.push(err as Error);
            }
        }
        if (original.length === 0 && errors.length === 0) {
            await interaction.reply({ content: "No channels were locked" });
            return;
        }
        if (original.length !== 0) await Redis.set(`lockdown:${interaction.guildID}`, JSON.stringify(original));
        const { caseID } = await createModLogEntry(this, { type: ModLogType.LOCKDOWN, guild: interaction.guild, gConfig, blame: interaction.member, reason });
        await interaction.reply({ content: `**${original.length}** ${plural("channel", original.length)} ${original.length === 1 ? "has" : "have"} been locked (case #${caseID})\n\nNote: Members with the **administrator** permission, and any roles or members that have \`Send Messages\` ticked on in the permission overwrites will still be able to send messages.${errorList("locking", errors)}` });
    });
