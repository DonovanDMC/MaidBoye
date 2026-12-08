import { AuditLogActionTypes, type EmbedOptions } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { addBlame, findAuditLogEntry, hasChange } from "../util/AuditLog.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLog } from "../util/Logging.ts";

export default defineEvent("voiceStateUpdate", async function voiceStateUpdateEvent(member, oldState) {
    const state = member.voiceState;
    if (oldState === null || state?.channelID !== oldState.channelID) return;
    await sendLog(this, member.guildID, LogEvents.VOICE_STATE_UPDATE, async () => {
        const embed = (text: string): ReturnType<typeof makeEmbed> => makeEmbed(true).setTitle(t("logs.titles.voiceStateUpdate")).setColor(Colors.gold).setDescription([`${t("logs.labels.member")}: **${member.tag}** (<@${member.id}>)`, text]);
        const embeds: Array<EmbedOptions> = [];
        for (const key of ["deaf", "mute"] as const) {
            if (state[key] === oldState[key]) continue;
            const entry = await findAuditLogEntry(member.guild, AuditLogActionTypes.MEMBER_UPDATE, e => e.targetID === member.id && hasChange(e, key, state[key]));
            embeds.push(addBlame(embed(key === "deaf" ? t("logs.member.deafened", state.deaf) : t("logs.member.muted", state.mute)), entry).toJSON());
        }
        const requested = state.requestToSpeakTimestamp?.getTime() ?? null;
        if (requested !== oldState.requestToSpeakTimestamp) embeds.push(embed(t("logs.member.requestedToSpeak", requested === null)).toJSON());
        if (state.selfDeaf !== oldState.selfDeaf) embeds.push(embed(t("logs.member.selfDeafened", state.selfDeaf)).toJSON());
        if (state.selfMute !== oldState.selfMute) embeds.push(embed(t("logs.member.selfMuted", state.selfMute)).toJSON());
        if (state.selfStream !== oldState.selfStream) embeds.push(embed(t("logs.member.streaming", state.selfStream)).toJSON());
        if (state.selfVideo !== oldState.selfVideo) embeds.push(embed(t("logs.member.camera", state.selfVideo)).toJSON());
        if (state.suppress !== oldState.suppress) embeds.push(embed(t("logs.member.suppressed", state.suppress)).toJSON());
        return { embeds };
    });
});
