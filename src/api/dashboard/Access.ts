import Config from "../../config/Config.ts";

import type MaidBoye from "../../Client.ts";
import type { Session } from "./Session.ts";
import type { Guild, Member } from "oceanic.js";

export type GuildAccess = { guild: Guild; member: Member; ok: true } | { ok: false; reason: "missing" | "notMember" | "permission" };

/** Checked on every request with the bot's own view of the server, not the list from when they logged in */
export async function guildAccess(client: MaidBoye, session: Session, id: string): Promise<GuildAccess> {
    if (!/^\d{15,21}$/.test(id)) return { ok: false, reason: "missing" };
    const guild = client.guilds.get(id);
    if (guild === undefined) return { ok: false, reason: "missing" };
    const member = await client.getMember(guild.id, session.user.id);
    if (member === null) return { ok: false, reason: "notMember" };
    if (!Config.developers.includes(member.id) && !member.permissions.has("MANAGE_GUILD")) return { ok: false, reason: "permission" };
    return { ok: true, guild, member };
}

export const isStaff = (session: Session): boolean => Config.developers.includes(session.user.id);
