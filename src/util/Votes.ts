import Config from "../config/Config.ts";
import UserConfig from "../db/Models/UserConfig.ts";
import Vote from "../db/Models/Vote.ts";
import { t } from "../i18n/index.ts";

import { type AchievementID, checkAchievements, unlockedText } from "./Achievements.ts";
import { Colors, Economy, Icons } from "./Constants.ts";
import { formatCoins, getCurrency, milestoneBadge, rewardVote } from "./Economy.ts";
import { makeEmbed } from "./Embeds.ts";
import { itemName } from "./Items.ts";
import { getLogger } from "./Logger.ts";
import { discordTime } from "./Moderation.ts";

import type MaidBoye from "../Client.ts";

const hour = (n: number): number => n * 60 * 60_000;
export interface VoteListEntry { cooldown: number; name: string; url: string }
export const VoteLists = {
    topgg: { cooldown: hour(12), name: "top.gg", url: "https://top.gg/bot/879918811791388705/vote" },
    discordbotlist: { cooldown: hour(12), name: "discordbotlist.com", url: "https://discordbotlist.com/bots/879918811791388705/upvote" },
    discordlist: { cooldown: hour(12), name: "discordlist.gg", url: "https://discordlist.gg/bot/879918811791388705/vote" },
    discoverfluxpointdev: { cooldown: hour(12), name: "discover.fluxpoint.dev", url: "https://discover.fluxpoint.dev/bot/879918811791388705" },
    discordplace: { cooldown: hour(24), name: "discord.place", url: "https://discord.place/bots/879918811791388705" },
    bumpedgg: { cooldown: hour(12), name: "bumped.gg", url: "https://bumped.gg/bot/879918811791388705" },
    discordplacecom: { cooldown: hour(12), name: "discordplace.com", url: "https://discordplace.com/bots/879918811791388705" },
} satisfies Record<string, VoteListEntry>;
export type VoteList = keyof typeof VoteLists;

// lists that don't tell us when someone votes, so there's nothing to reward or count
export const UntrackedVoteLists: Array<{ name: string; url: string }> = [
    { name: "discordbots.net", url: "https://discordbots.net/bot/4148-maid-boye" },
    { name: "discordextremelist.xyz", url: "https://discordextremelist.xyz/en-US/bots/879918811791388705" },
];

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
            .setTitle(t("developer.votes.title", vote.test))
            .setDescription([
                t("developer.votes.line", user ? `**${user.tag}** (<@${user.id}>)` : `<@${vote.user}>`, vote.test, list, vote.weight ?? 1),
                ...(total === null ? [] : [t("developer.votes.total", total)]),
            ].join("\n"))
            .setThumbnail(user?.avatarURL() ?? Icons.bot)
            .setColor(vote.test ? Colors.gold : Colors.green)
            .toJSON(true),
        allowedMentions: { users: false },
    }).catch((err: unknown) => { log.warn("Failed to post to the votes channel:", err); });
}

async function thank(client: MaidBoye, vote: Vote, total: number, reward: { coins: number; crates: number }, unlocked: Array<AchievementID>): Promise<void> {
    // a voter without a row has the default preferences, so they get it
    const uConfig = await UserConfig.get(vote.userID, false);
    if (uConfig?.preferences.disableVoteDMs) return;
    const user = await client.getUser(vote.userID);
    if (user === null || user.bot) return;
    try {
        const dm = await user.createDM();
        const currency = await getCurrency();
        // dms count as nsfw, so nothing is left out
        const achievements = unlockedText(unlocked, currency, true);
        await dm.createMessage({
            content: [
                t("commands.vote.thanks", VoteLists[vote.list].name, total, formatCoins(reward.coins, currency), itemName("vote-crate", reward.crates), discordTime(vote.expiresAt, "R")),
                ...(Economy.milestones.includes(total) ? [t("commands.vote.milestone", milestoneBadge(total), total)] : []),
                ...(achievements === null ? [] : [achievements]),
            ].join("\n\n"),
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
        expiresAt: incoming.expiresAt ?? new Date(Date.now() + VoteLists[incoming.list].cooldown),
    });
    if (vote === null) {
        log.debug(`Ignoring a repeat of ${incoming.user}'s vote on ${VoteLists[incoming.list].name}`);
        return null;
    }
    const [total, reward] = await Promise.all([Vote.getCount(vote.userID), rewardVote(vote)]);
    // the vote one, and any coin ones the reward reaches. they're told in the thank you dm
    const unlocked = await checkAchievements(vote.userID).catch((err: unknown) => {
        log.error(`Checking ${vote.userID}'s achievements failed:`, err);
        return [];
    });
    log.info(`${vote.userID} voted on ${VoteLists[vote.list].name} (${total} total)`);
    // not waited on, the lists give up after a few seconds and send it again
    void Promise.all([postToVotesChannel(client, incoming, total), thank(client, vote, total, reward, unlocked)]);
    return vote;
}
