import { AuditLogActionTypes, type EmbedOptions, StageInstancePrivacyLevels } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { blameEmbed, findAuditLogEntry } from "../util/AuditLog.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLog } from "../util/Logging.ts";
import { enumName } from "../util/Names.ts";

export default defineEvent("stageInstanceUpdate", async function stageInstanceUpdateEvent(stage, oldStage) {
    if (oldStage === null) return;
    await sendLog(this, stage.guildID, LogEvents.STAGE_INSTANCE_UPDATE, async () => {
        const embeds: Array<EmbedOptions> = [];
        const change = (what: string, before: string, after: string): void => {
            embeds.push(makeEmbed(true).setTitle("Stage Instance Updated").setColor(Colors.gold).setDescription([`Stage Instance: <#${stage.channelID}>`, `This stage instance's ${what} was updated.`])
                .addField(`Old ${what[0]!.toUpperCase()}${what.slice(1)}`, before || "None", false).addField(`New ${what[0]!.toUpperCase()}${what.slice(1)}`, after || "None", false).toJSON());
        };
        const event = (id: string | null): string => (id === null ? "None" : `**${stage.guild.scheduledEvents.get(id)?.name ?? "Unknown Name"}** (${id})`);
        if (stage.scheduledEventID !== oldStage.scheduledEventID) change("scheduled event", event(oldStage.scheduledEventID), event(stage.scheduledEventID));
        if (stage.privacyLevel !== oldStage.privacyLevel) change("privacy level", enumName(StageInstancePrivacyLevels, oldStage.privacyLevel), enumName(StageInstancePrivacyLevels, stage.privacyLevel));
        if (stage.topic !== oldStage.topic) change("topic", oldStage.topic, stage.topic);
        if (embeds.length === 0) return null;
        const blame = blameEmbed("Stage Instance Update: Blame", await findAuditLogEntry(stage.guild, AuditLogActionTypes.STAGE_INSTANCE_UPDATE, entry => entry.targetID === stage.id));
        if (blame) embeds.push(blame);
        return { embeds };
    });
});
