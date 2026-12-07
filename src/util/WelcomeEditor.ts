import { randomBytes } from "node:crypto";

import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { type InteractionContent, type Member, type MessageActionRow } from "oceanic.js";

import Redis from "../db/Redis.ts";

import { makeEmbed } from "./Embeds.ts";
import State from "./State.ts";
import { formatWelcome } from "./Welcome.ts";

import type GuildConfig from "../db/Models/GuildConfig.ts";

const TTL = 15 * 60;
const key = (guild: string, id: string, type: "join" | "leave"): string => `welcome-set:${guild}:${id}:${type}`;

export async function savePending(guild: string, join: string, leave: string): Promise<string> {
    const id = randomBytes(9).toString("base64url");
    await Redis.send("SET", [key(guild, id, "join"), join, "EX", String(TTL)]);
    await Redis.send("SET", [key(guild, id, "leave"), leave, "EX", String(TTL)]);
    return id;
}

export async function getPending(guild: string, id: string): Promise<{ join: string; leave: string } | null> {
    const [join, leave] = await Promise.all([Redis.get(key(guild, id, "join")), Redis.get(key(guild, id, "leave"))]);
    return join === null || leave === null ? null : { join, leave };
}

export async function clearPending(guild: string, id: string): Promise<void> {
    await Redis.del(key(guild, id, "join"), key(guild, id, "leave"));
}

export function welcomePreview(gConfig: GuildConfig, member: Member, id: string, join: string, leave: string): InteractionContent {
    const button = (action: string): string => State.new(member.id, "welcome", action).with("uuid", id).encode();
    return {
        content: "A preview of the join and leave messages are shown below. If they look ok, click **OK** below to continue, else click **Edit** to change the message, or **Cancel** to cancel. If you would like a reference of the variables you can use, click **Show Variables**.",
        embeds: [
            makeEmbed(false).setTitle("Join Message").setDescription(formatWelcome(gConfig, member, "join", join).content).toJSON(),
            makeEmbed(false).setTitle("Leave Message").setDescription(formatWelcome(gConfig, member, "leave", leave).content).toJSON(),
        ],
        components: new ComponentBuilder<MessageActionRow>()
            .addInteractionButton({ customID: button("set-message"), label: "OK", style: ButtonColors.GREEN })
            .addInteractionButton({ customID: button("edit-message"), label: "Edit", style: ButtonColors.BLURPLE })
            .addInteractionButton({ customID: button("show-variables"), label: "Show Variables", style: ButtonColors.BLURPLE })
            .addInteractionButton({ customID: button("cancel"), label: "Cancel", style: ButtonColors.RED })
            .toJSON(),
    };
}
