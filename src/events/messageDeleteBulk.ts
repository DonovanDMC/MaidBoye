import { AuditLogActionTypes, Base, Message } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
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
            t("logs.bulk.begin"),
            `${t("logs.labels.totalMessages")}: ${messages.length}`,
            `${t("logs.labels.server")}: ${guild?.name ?? t("logs.values.unknown")} (${guildID})`,
            `${t("logs.labels.channel")}: ${channel?.name ?? t("logs.values.unknown")} (${first.channelID})`,
            "",
            t("logs.bulk.messages"),
            ...sorted.map(msg => `[${Base.getCreatedAt(msg.id).toUTCString()}][${msg instanceof Message ? msg.author.tag : t("logs.values.unknownAuthor")}]: ${msg instanceof Message ? msg.content || t("logs.values.noContent") : t("logs.unknownContent")}`),
            t("logs.bulk.endMessages"),
            "",
            t("logs.bulk.disclaimers"),
            t("logs.bulk.notCached"),
            t("logs.bulk.disable"),
            t("logs.bulk.endDisclaimers"),
            t("logs.bulk.end"),
        ].join("\n");
        const embed = makeEmbed(true).setTitle(t("logs.titles.bulkMessageDeletion")).setColor(Colors.red).setDescription([`${t("logs.labels.channel")}: <#${first.channelID}>`, `${t("logs.labels.totalDeleted")}: **${messages.length}**`]);
        addBlame(embed, await findAuditLogEntry(guild, AuditLogActionTypes.MESSAGE_BULK_DELETE, entry => entry.targetID === first.channelID));
        return { embeds: embed.toJSON(true), files: [{ name: "report.txt", contents: Buffer.from(text) }] };
    });
});
