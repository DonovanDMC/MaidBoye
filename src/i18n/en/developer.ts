// the eval buttons, only the developers see these
export default {
    eval: {
        attached: "see attached file",
        time: (time: string): string => `Time Taken: ${time}`,
        input: "Input",
        output: "Output",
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
        title: (joined: boolean): string => (joined ? "Guild Joined" : "Guild Left"),
    },
    // the votes webhook
    votes: {
        title: (test: boolean): string => (test ? "Test Vote" : "New Vote"),
        line: (user: string, test: boolean, list: string, weight: number): string => `${user} ${test ? "sent a test vote from" : "voted on"} **${list}**${weight > 1 ? ` (counts as ${weight})` : ""}`,
        total: (total: number): string => `They've voted **${total.toLocaleString()}** time${total === 1 ? "" : "s"}.`,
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
