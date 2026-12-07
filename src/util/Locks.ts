import { type AnyTextableGuildChannelWithoutThreads, type ChannelTypes, type Guild, OverwriteTypes, TextableGuildChannelsWithoutThreadsTypes } from "oceanic.js";

import { LockPermissions, LockPermissionsList } from "./Constants.ts";

// lock:<channel> holds [allow, deny] of @everyone from before the lock, lockdown:<guild> holds [channel, allow, deny] for each channel it locked

export interface Overwrite { allow: bigint; deny: bigint }

export function isLockable(channel: { type: ChannelTypes }): channel is AnyTextableGuildChannelWithoutThreads {
    return (TextableGuildChannelsWithoutThreadsTypes as ReadonlyArray<ChannelTypes>).includes(channel.type);
}

export function lockableChannels(guild: Guild): Array<AnyTextableGuildChannelWithoutThreads> {
    return guild.channels.filter(isLockable);
}

export function everyone(channel: AnyTextableGuildChannelWithoutThreads): Overwrite {
    const overwrite = channel.permissionOverwrites.get(channel.guildID);
    return { allow: overwrite?.allow ?? 0n, deny: overwrite?.deny ?? 0n };
}

export const fullyLocked = (current: Overwrite): boolean => (current.deny & LockPermissions) === LockPermissions;
export const partlyLocked = (current: Overwrite): boolean => (current.deny & LockPermissions) !== 0n;

export function locked(current: Overwrite): Overwrite {
    return { allow: current.allow & ~LockPermissions, deny: current.deny | LockPermissions };
}

export function unlocked(current: Overwrite, before: Overwrite): Overwrite {
    let { allow, deny } = current;
    for (const perm of LockPermissionsList) {
        if (!(before.deny & perm)) deny &= ~perm;
        if (before.allow & perm) allow |= perm;
    }
    return { allow, deny };
}

export const serialize = (overwrite: Overwrite): [string, string] => [String(overwrite.allow), String(overwrite.deny)];
export const deserialize = ([allow, deny]: [string, string]): Overwrite => ({ allow: BigInt(allow), deny: BigInt(deny) });

export async function setEveryone(channel: AnyTextableGuildChannelWithoutThreads, overwrite: Overwrite, reason: string): Promise<void> {
    if (overwrite.allow === 0n && overwrite.deny === 0n) await channel.deletePermission(channel.guildID, reason);
    else await channel.editPermission(channel.guildID, { allow: overwrite.allow, deny: overwrite.deny, reason, type: OverwriteTypes.ROLE });
}
