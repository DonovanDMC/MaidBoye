import { type Guild, type Member } from "oceanic.js";

import LogEvent, { LogEvents } from "../db/Models/LogEvent.ts";
import Redis from "../db/Redis.ts";
import { t } from "../i18n/index.ts";

import { makeEmbed } from "./Embeds.ts";

import type MaidBoye from "../Client.ts";

// invites:<guild>:<code> holds each invite's uses, a join is whichever went up
const key = (guild: string, code: string): string => `invites:${guild}:${code}`;

export async function seedInvites(guild: Guild): Promise<void> {
    const invites = await guild.getInvites();
    if (invites.length !== 0) await Redis.send("MSET", invites.flatMap(invite => [key(guild.id, invite.code), String(invite.uses)]));
}

export async function trackJoin(client: MaidBoye, member: Member): Promise<void> {
    const events = await LogEvent.getType(member.guildID, LogEvents.INVITE_TRACKING);
    if (events.length === 0) return;
    const invites = await member.guild.getInvites();
    if (invites.length === 0) return;
    const saved = await Redis.send("MGET", invites.map(invite => key(member.guildID, invite.code))) as Array<string | null>;
    const used = invites.find((invite, i) => saved[i] !== null && Number(saved[i]) < invite.uses);
    await Redis.send("MSET", invites.flatMap(invite => [key(member.guildID, invite.code), String(invite.uses)]));
    if (used === undefined) return;
    for (const event of events) {
        await event.execute(client, {
            embeds: makeEmbed(true, member).setTitle(t("logs.inviteTracking")).setDescription(t("logs.joinedWith", member.mention, used.code)).toJSON(true),
        });
    }
}

export async function trackCreate(guild: string, code: string): Promise<void> {
    if ((await LogEvent.getType(guild, LogEvents.INVITE_TRACKING)).length === 0) return;
    await Redis.set(key(guild, code), "0");
}

export async function trackDelete(guild: string, code: string): Promise<void> {
    await Redis.del(key(guild, code));
}
