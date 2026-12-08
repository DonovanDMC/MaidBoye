import { AuditLogActionTypes, type EmbedOptions, StageInstancePrivacyLevels } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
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
            embeds.push(makeEmbed(true).setTitle(t("logs.titles.stageInstanceUpdated")).setColor(Colors.gold).setDescription([`${t("logs.labels.stageInstance")}: <#${stage.channelID}>`, t("logs.stage.changed", what)])
                .addField(t("logs.old", what), before || t("logs.values.none"), false).addField(t("logs.new", what), after || t("logs.values.none"), false).toJSON());
        };
        const event = (id: string | null): string => (id === null ? t("logs.values.none") : `**${stage.guild.scheduledEvents.get(id)?.name ?? t("logs.values.unknownName")}** (${id})`);
        if (stage.scheduledEventID !== oldStage.scheduledEventID) change(t("logs.fields.scheduledEvent"), event(oldStage.scheduledEventID), event(stage.scheduledEventID));
        if (stage.privacyLevel !== oldStage.privacyLevel) change(t("logs.fields.privacyLevel"), enumName(StageInstancePrivacyLevels, oldStage.privacyLevel), enumName(StageInstancePrivacyLevels, stage.privacyLevel));
        if (stage.topic !== oldStage.topic) change(t("logs.fields.topic"), oldStage.topic, stage.topic);
        if (embeds.length === 0) return null;
        const blame = blameEmbed(t("logs.titles.stageInstanceUpdateBlame"), await findAuditLogEntry(stage.guild, AuditLogActionTypes.STAGE_INSTANCE_UPDATE, entry => entry.targetID === stage.id));
        if (blame) embeds.push(blame);
        return { embeds };
    });
});
