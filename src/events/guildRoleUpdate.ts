import { AuditLogActionTypes, Permissions } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { findAuditLogEntry } from "../util/AuditLog.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { sendLog, UpdateLog } from "../util/Logging.ts";
import { hex, roleManagedBy } from "../util/LogInfo.ts";
import { PermissionsByName } from "../util/Names.ts";

import type { PermissionName } from "oceanic.js";

export default defineEvent("guildRoleUpdate", async function guildRoleUpdateEvent(role, oldRole) {
    if (oldRole === null) return;
    await sendLog(this, role.guildID, LogEvents.ROLE_UPDATE, async () => {
        const log = new UpdateLog("Role Updated", "role", `Role: <@&${role.id}>`);
        log.change("color", hex(oldRole.colors.primaryColor), hex(role.colors.primaryColor));
        if (role.hoist !== oldRole.hoist) log.add(`This role was ${role.hoist ? "hoisted" : "unhoisted"}.`);
        if (role.mentionable !== oldRole.mentionable) log.add(`This role was made ${role.mentionable ? "mentionable" : "unmentionable"}.`);
        log.change("name", oldRole.name, role.name);
        const before = BigInt(oldRole.permissions.allow), after = role.permissions.allow;
        const names = (value: bigint, other: bigint): Array<string> => (Object.entries(Permissions) as Array<[PermissionName, bigint]>).filter(([, bit]) => (value & bit) === bit && (other & bit) !== bit).map(([name]) => PermissionsByName[name]);
        log.diff("This role's permissions were changed.", names(after, before), names(before, after));
        if (role.managed !== oldRole.managed || JSON.stringify(role.tags) !== JSON.stringify(oldRole.tags)) {
            log.change("managed status", oldRole.managed ? await roleManagedBy(this, role, oldRole.tags) : "None", role.managed ? await roleManagedBy(this, role) : "None");
        }
        return log.finish(async () => findAuditLogEntry(role.guild, AuditLogActionTypes.ROLE_UPDATE, entry => entry.targetID === role.id));
    });
});
