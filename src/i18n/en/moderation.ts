// shared by the moderation commands
export default {
    self: (verb: string): string => `H-hey! You can't ${verb} yourself..`,
    owner: (verb: string): string => `H-hey! You can't ${verb} the server owner..`,
    outranksYou: (verb: string): string => `U-um, their highest role is as high as yours or higher, so you can't ${verb} them..`,
    outranksMe: (verb: string): string => `S-sorry, their highest role is as high as mine or higher, so I can't ${verb} them..`,
    failed: (verb: string, user: string, error: string): string => `I-I couldn't ${verb} ${user}..\n\`${error}\``,
    dm: {
        action: (action: string, guild: string, blame: string | null): string => `You were ${action} **${guild}**${blame === null ? "" : ` by ${blame}`}.`,
        reason: (reason: string): string => `Reason:\n\`\`\`\n${reason}\`\`\``,
        expires: (time: string | null): string => `Expires: ${time ?? "**Never**"}`,
        failed: (error: string): string => `\nI couldn't DM them though.. \`${error}\``,
    },
    caseText: (caseID: number, channel: string | null): string => `Case #${caseID}${channel === null ? "" : ` (<#${channel}>)`}`,
    duration: {
        days: (verb: string): string => `How many days the ${verb} lasts`,
        hours: (verb: string): string => `How many hours the ${verb} lasts`,
        minutes: (verb: string): string => `How many minutes the ${verb} lasts`,
    },
    options: {
        hideReason: "Hide the reason from anyone without Manage Server",
        deleteHours: "How many hours of their messages to delete",
    },
    hidden: "**[HIDDEN]**",
    lockNote: "Admins, and any roles or members with `Send Messages` allowed in the channel's permissions, can still talk..",
    modlogSettings: {
        MODLOG_CASE_DELETING_ENABLED: "Case Deleting",
        MODLOG_CASE_EDITING_ENABLED: "Case Editing",
        MODLOG_MODIFY_OTHERS_CASES_ENABLED: "Modify Others' Cases (Edit & Delete)",
    },
};
