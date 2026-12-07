import { AuditLogActionTypes, type EmbedOptions } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { addBlame, findAuditLogEntry, hasChange } from "../util/AuditLog.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { Colors } from "../util/Constants.ts";
import { makeEmbed } from "../util/Embeds.ts";
import { sendLog } from "../util/Logging.ts";

export default defineEvent("voiceStateUpdate", async function voiceStateUpdateEvent(member, oldState) {
    const state = member.voiceState;
    if (oldState === null || state?.channelID !== oldState.channelID) return;
    await sendLog(this, member.guildID, LogEvents.VOICE_STATE_UPDATE, async () => {
        const embed = (text: string): ReturnType<typeof makeEmbed> => makeEmbed(true).setTitle("Voice State Update").setColor(Colors.gold).setDescription([`Member: **${member.tag}** (<@${member.id}>)`, text]);
        const embeds: Array<EmbedOptions> = [];
        for (const key of ["deaf", "mute"] as const) {
            if (state[key] === oldState[key]) continue;
            const entry = await findAuditLogEntry(member.guild, AuditLogActionTypes.MEMBER_UPDATE, e => e.targetID === member.id && hasChange(e, key, state[key]));
            embeds.push(addBlame(embed(`This member was ${key === "deaf" ? (state.deaf ? "deafened" : "undeafened") : (state.mute ? "muted" : "unmuted")}.`), entry).toJSON());
        }
        const requested = state.requestToSpeakTimestamp?.getTime() ?? null;
        if (requested !== oldState.requestToSpeakTimestamp) embeds.push(embed(`This member ${requested === null ? "cancelled their request" : "requested"} to speak.`).toJSON());
        if (state.selfDeaf !== oldState.selfDeaf) embeds.push(embed(`This member ${state.selfDeaf ? "deafened" : "undeafened"} themselves.`).toJSON());
        if (state.selfMute !== oldState.selfMute) embeds.push(embed(`This member ${state.selfMute ? "muted" : "unmuted"} themselves.`).toJSON());
        if (state.selfStream !== oldState.selfStream) embeds.push(embed(`This member ${state.selfStream ? "started" : "stopped"} streaming.`).toJSON());
        if (state.selfVideo !== oldState.selfVideo) embeds.push(embed(`This member ${state.selfVideo ? "started" : "stopped"} sharing their camera.`).toJSON());
        if (state.suppress !== oldState.suppress) embeds.push(embed(`This member was ${state.suppress ? "suppressed" : "unsuppressed"}.`).toJSON());
        return { embeds };
    });
});
