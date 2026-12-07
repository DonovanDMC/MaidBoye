import { AuditLogActionTypes, Base, Message } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { addBlame, findAuditLogEntry } from "../util/AuditLog.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLog } from "../util/Logging.ts";

export default defineEvent("messageDeleteBulk", async function messageDeleteBulkEvent(messages) {
    const [first] = messages;
    const guildID = first === undefined ? null : (first instanceof Message ? first.guildID : first.guildID ?? null);
    if (!first || !guildID) return;
    const guild = this.guilds.get(guildID);
    await sendLog(this, guildID, LogEvents.MESSAGE_DELETE_BULK, async () => {
        const channel = await this.getGuildChannel(first.channelID);
        // discord sends them in any order
        const sorted = messages.toSorted((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1));
        const text = [
            "-- Begin Bulk Deletion Report --",
            `Total Messages: ${messages.length}`,
            `Server: ${guild?.name ?? "Unknown"} (${guildID})`,
            `Channel: ${channel?.name ?? "Unknown"} (${first.channelID})`,
            "",
            "-- Begin Messages --",
            ...sorted.map(msg => `[${Base.getCreatedAt(msg.id).toUTCString()}][${msg instanceof Message ? msg.author.tag : "Unknown Author"}]: ${msg instanceof Message ? msg.content || "[No Content]" : "[Unknown Content]"}`),
            "-- End Messages --",
            "",
            "-- Begin Disclaimers --",
            "* Messages sent before Maid Boye last started can't be shown.",
            "* If you do not want bulk delete reports to be made, disable logging for Bulk Message Delete.",
            "-- End Disclaimers --",
            "-- End Bulk Deletion Report --",
        ].join("\n");
        const embed = makeEmbed(true).setTitle("Bulk Message Deletion").setColor(Colors.red).setDescription([`Channel: <#${first.channelID}>`, `Total Deleted: **${messages.length}**`]);
        addBlame(embed, await findAuditLogEntry(guild, AuditLogActionTypes.MESSAGE_BULK_DELETE, entry => entry.targetID === first.channelID));
        return { embeds: embed.toJSON(true), files: [{ name: "report.txt", contents: Buffer.from(text) }] };
    });
});
