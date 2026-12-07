import Config from "../config/Config.ts";
import UserConfig from "../db/Models/UserConfig.ts";
import Vote, { type VoteList } from "../db/Models/Vote.ts";

import { Colors, Icons } from "./Constants.ts";
import { makeEmbed } from "./Embeds.ts";
import { getLogger } from "./Logger.ts";
import { discordTime } from "./Moderation.ts";

import type MaidBoye from "../Client.ts";

export const VoteLists: Record<VoteList, { name: string; url: (id: string) => string }> = {
    topgg: { name: "top.gg", url: id => `https://top.gg/bot/${id}/vote` },
    discordbotlist: { name: "discordbotlist.com", url: id => `https://discordbotlist.com/bots/${id}/upvote` },
    discordlist: { name: "discordlist.gg", url: id => `https://discordlist.gg/bot/${id}/vote` },
};

export const VOTE_COOLDOWN = 12 * 60 * 60_000;

export interface IncomingVote {
    expiresAt?: Date;
    externalID?: string | null;
    list: VoteList;
    test: boolean;
    user: string;
    weight?: number;
}

const log = getLogger("Votes");

async function postToVotesChannel(client: MaidBoye, vote: IncomingVote, total: number | null): Promise<void> {
    const hook = Config.webhooks.votes;
    if (hook === null) return;
    const user = await client.getUser(vote.user);
    const list = VoteLists[vote.list].name;
    await client.rest.webhooks.execute(hook.id, hook.token, {
        embeds: makeEmbed(false)
            .setTitle(vote.test ? "Test Vote" : "New Vote")
            .setDescription([
                `${user ? `**${user.tag}** (<@${user.id}>)` : `<@${vote.user}>`} ${vote.test ? "sent a test vote from" : "voted on"} **${list}**${(vote.weight ?? 1) > 1 ? ` (counts as ${vote.weight})` : ""}`,
                ...(total === null ? [] : [`They've voted **${total.toLocaleString()}** time${total === 1 ? "" : "s"}.`]),
            ].join("\n"))
            .setThumbnail(user?.avatarURL() ?? Icons.bot)
            .setColor(vote.test ? Colors.gold : Colors.green)
            .toJSON(true),
        allowedMentions: { users: false },
    }).catch((err: unknown) => { log.warn("Failed to post to the votes channel:", err); });
}

async function thank(client: MaidBoye, vote: Vote, total: number): Promise<void> {
    // a voter without a row has the default preferences, so they get it
    const uConfig = await UserConfig.get(vote.userID, false);
    if (uConfig?.preferences.disableVoteDMs) return;
    const user = await client.getUser(vote.userID);
    if (user === null || user.bot) return;
    try {
        const dm = await user.createDM();
        await dm.createMessage({
            content: [
                `Thanks for voting for me on **${VoteLists[vote.list].name}**! That's **${total.toLocaleString()}** vote${total === 1 ? "" : "s"} from you.`,
                `You can vote there again ${discordTime(vote.expiresAt, "R")}.`,
                "-# You can turn these off with `/preferences`.",
            ].join("\n"),
        });
    } catch {
        // closed dms, or no mutual servers
    }
}

export async function recordVote(client: MaidBoye, incoming: IncomingVote): Promise<Vote | null> {
    if (incoming.test) {
        log.info(`Test vote from ${incoming.user} on ${VoteLists[incoming.list].name}`);
        void postToVotesChannel(client, incoming, null);
        return null;
    }
    const vote = await Vote.create({
        list: incoming.list,
        user: incoming.user,
        weight: incoming.weight,
        externalID: incoming.externalID,
        expiresAt: incoming.expiresAt ?? new Date(Date.now() + VOTE_COOLDOWN),
    });
    if (vote === null) {
        log.debug(`Ignoring a repeat of ${incoming.user}'s vote on ${VoteLists[incoming.list].name}`);
        return null;
    }
    const total = await Vote.getCount(vote.userID);
    log.info(`${vote.userID} voted on ${VoteLists[vote.list].name} (${total} total)`);
    // not waited on, the lists give up after a few seconds and send it again
    void Promise.all([postToVotesChannel(client, incoming, total), thank(client, vote, total)]);
    return vote;
}
