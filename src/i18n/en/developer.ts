// the eval buttons, only the developers see these
export default {
    // the @mention commands, plain since they're only for us
    commands: {
        help: (list: string): string => `Developer commands, used as @mention <command>:\n${list}`,
        usage: (usage: string): string => `Usage: \`${usage}\``,
        badUser: "That isn't a user id or mention.",
        badAmount: "That isn't a whole number.",
        badItem: (items: string): string => `That isn't an item. Items: ${items}`,
        coins: (user: string, amount: number, balance: number): string => `${amount >= 0 ? "Gave" : "Took"} ${Math.abs(amount).toLocaleString()} coins ${amount >= 0 ? "to" : "from"} ${user}, they have ${balance.toLocaleString()} now.`,
        notEnoughCoins: (user: string, balance: number): string => `${user} only has ${balance.toLocaleString()} coins.`,
        item: (user: string, item: string, amount: number, total: number): string => `${amount >= 0 ? "Gave" : "Took"} ${Math.abs(amount)}x ${item} ${amount >= 0 ? "to" : "from"} ${user}, they have ${total} now.`,
        notEnoughItems: (user: string, item: string): string => `${user} doesn't have that many ${item}.`,
        chat: (disabled: boolean, changed: boolean): string => `Chat is ${changed ? "now " : ""}${disabled ? "off everywhere, mentions only get the fixed replies" : "on, servers and users can still turn it off"}.`,
        cooldowns: (user: string, count: number): string => `Cleared ${count} ${count === 1 ? "cooldown" : "cooldowns"} for ${user}.`,
        premiumCreated: (kind: string, owner: string, id: string): string => `Made a test ${kind} entitlement for ${owner}: \`${id}\`. Remove it with \`premium remove ${owner}\`.`,
        premiumRemoved: (owner: string, count: number): string => (count === 0 ? `${owner} has no test entitlements.` : `Removed ${count} test ${count === 1 ? "entitlement" : "entitlements"} from ${owner}.`),
        premiumNoSKU: (kind: string): string => `There's no ${kind} SKU set.`,
        premiumTestMode: "Discord doesn't allow test entitlements for boosters. Turn on **Application Test Mode** (User Settings → Advanced, with this app's ID) and buy them from the store page or `/premium info`. Nothing is charged.",
        premiumFailed: (error: string): string => `Discord refused that: ${error}`,
    },
    eval: {
        attached: "see attached file",
        time: (time: string): string => `Time Taken: ${time}`,
        input: "Input",
        output: "Output",
    },
    // the webhook for flagged chat replies
    chatFlag: {
        title: (nsfw: boolean): string => `Flagged chat reply (${nsfw ? "age-restricted" : "safe"} persona)`,
        prompt: "Message",
        promptDeleted: "*deleted before it was flagged*",
        response: "Reply",
        details: (author: string, flagger: string, guild: string | null, link: string): string => `Mentioned by: ${author}\nFlagged by: ${flagger}\nServer: ${guild ?? "DMs"}\n${link}`,
    },
    // the guild join and leave webhook
    guilds: {
        count: (count: number): string => `Guild #${count}`,
        guildInfo: "**Guild Info**:",
        inviteInfo: "**Invite Info**:",
        name: "Name",
        id: "ID",
        owner: "Owner",
        members: (count: number, large: boolean): string => `${count} (Large: ${large ? "Yes" : "No"})`,
        membersLabel: "Members",
        channels: "Channels",
        inviter: "Inviter",
        source: "Source",
        permissions: "Permissions",
        unknown: "Unknown",
        unreadableState: (state: string): string => `Unknown (couldn't read \`${state}\`)`,
        title: (joined: boolean): string => (joined ? "Guild Joined" : "Guild Left"),
    },
    // the votes webhook
    votes: {
        title: (test: boolean): string => (test ? "Test Vote" : "New Vote"),
        line: (user: string, test: boolean, list: string, weight: number): string => `${user} ${test ? "sent a test vote from" : "voted on"} **${list}**${weight > 1 ? ` (counts as ${weight})` : ""}`,
        total: (total: number): string => `They've voted **${total.toLocaleString()}** time${total === 1 ? "" : "s"}.`,
    },
    // client warn and error events, on the error webhook
    clientEvent: {
        warn: "Client Warning",
        error: "Client Error",
        shard: (id: number): string => `Shard #${id}`,
    },
    // the status webhook
    shards: {
        Ready: { title: "Shard Ready", body: (id: number): string => `Shard #${id} is ready.` },
        Disconnect: { title: "Shard Disconnect", body: (id: number): string => `Shard #${id} disconnected.` },
        Resume: { title: "Shard Resume", body: (id: number): string => `Shard #${id} resumed.` },
        footer: (shard: number, total: number): string => `Shard ${shard}/${total}`,
    },
    deletedResponse: "Deleted the response.",
    deletedBoth: "Deleted both messages.",
    deletedResponseOnly: "Deleted the response, but I couldn't delete your message..",
    deletedInvocation: "Deleted your message.",
    invocationFailed: "I couldn't delete your message..",
};
