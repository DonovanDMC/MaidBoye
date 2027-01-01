import {
    type AnyInteractionGateway,
    ApplicationCommandTypes,
    DiscordRESTError,
    JSONErrorCodes,
    InteractionTypes,
    MessageFlags,
    type PermissionName,
    ComponentTypes,
} from "oceanic.js";

import Config from "../config/Config.ts";
import GuildConfig from "../db/Models/GuildConfig.ts";
import UserConfig from "../db/Models/UserConfig.ts";
import Redis from "../db/Redis.ts";
import { t, tPlain } from "../i18n/index.ts";
import { announceAchievements } from "../util/Achievements.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import Command, { inGuild, type AckResult, type AnyCommand, type AutocompleteInteraction, type CommandInteraction, type ComponentInteraction, type ModalSubmitInteraction, ValidLocation } from "../util/cmd/Command.ts";
import CommandHandler from "../util/cmd/CommandHandler.ts";
import { Links } from "../util/Constants.ts";
import { trackInteraction } from "../util/DiscordplaceUsage.ts";
import { type ErrorSource, handleError } from "../util/handlers/ExceptionHandler.ts";
import { Handlers } from "../util/interactions/Handlers.ts";
import { runLeveling } from "../util/Leveling.ts";
import { debug, getLogger } from "../util/Logger.ts";
import { interactionChannelName, interactionGuildName, PermissionsByName } from "../util/Names.ts";
import { cooldownFor } from "../util/Premium.ts";
import { commandAction, isAudited, recordAudit } from "../util/StaffAudit.ts";
import State from "../util/State.ts";
import { track } from "../util/Stats.ts";

import type MaidBoye from "../Client.ts";

type Interaction = CommandInteraction | ComponentInteraction | ModalSubmitInteraction | AutocompleteInteraction;
const log = getLogger("Interactions");

function ephemeral(content: string): { content: string; flags: number } {
    return { content, flags: MessageFlags.EPHEMERAL };
}

function where(interaction: Interaction): Array<string> {
    return [
        `User: **${interaction.user.tag}** (${interaction.user.id})`,
        `Guild: **${interactionGuildName(interaction)}** (${interaction.guildID ?? "DM"})`,
        `Channel: **${interactionChannelName(interaction)}** (${interaction.channelID})`,
    ];
}

async function reportError(client: MaidBoye, interaction: Exclude<Interaction, AutocompleteInteraction>, err: unknown, type: ErrorSource, context: Array<string>): Promise<void> {
    const code = await handleError(client, err, type, [...where(interaction), ...context].join("\n"));
    await interaction.reply(ephemeral(t("common.checks.error", code, Links.discord)))
        .catch((replyErr: unknown) => { log.error("Failed to reply with the error code:", replyErr); });
}

function stringifyArguments(interaction: CommandInteraction): string | null {
    if (interaction.data.options.raw.length === 0) return null;
    const [sub, group] = interaction.data.options.getSubCommand() ?? [];
    const args = interaction.data.options.getOptions();
    return [group, sub, ...args.map(arg => `${arg.name}: ${String(arg.value)}`)].filter(Boolean).join(" ");
}

async function checkRestrictions(cmd: AnyCommand, interaction: CommandInteraction): Promise<boolean> {
    if (cmd.restrictions.includes("beta") && !Config.development) {
        track("FAILED_RESTRICTION", "beta");
        await interaction.reply(ephemeral(t("common.checks.development")));
        return false;
    }
    if (cmd.restrictions.includes("nsfw")) {
        const nsfw = !inGuild(interaction) || ("nsfw" in interaction.channel && interaction.channel.nsfw);
        if (!nsfw) {
            track("FAILED_RESTRICTION", "nsfw");
            await interaction.reply(ephemeral(t("common.checks.nsfw")));
            return false;
        }
    }
    return true;
}

async function checkPermissions(client: MaidBoye, cmd: AnyCommand, interaction: CommandInteraction): Promise<boolean> {
    if (!interaction.member || Config.developers.includes(interaction.user.id)) return true;
    const missing = (list: Array<[PermissionName, boolean]>, has: (perm: PermissionName) => boolean): Array<string> =>
        list.filter(([perm, optional]) => !optional && !has(perm)).map(([perm]) => `- ${PermissionsByName[perm]}`);

    const user = missing(cmd.userPermissions, perm => interaction.member.permissions.has(perm));
    if (user.length !== 0) {
        await interaction.reply(ephemeral(t("common.checks.userPermissions", user.join("\n"))));
        return false;
    }
    const appPermissions = interaction.appPermissions;
    const bot = missing(cmd.botPermissions, perm => appPermissions.has(perm));
    if (bot.length !== 0) {
        await interaction.reply(ephemeral(t("common.checks.botPermissions", bot.join("\n"))));
        return false;
    }
    return true;
}

// per user and command, set only if it isn't so two uses at once can't both get through
async function checkCooldown(cmd: AnyCommand, interaction: CommandInteraction): Promise<boolean> {
    if (cmd.cooldown === 0 || Config.developers.includes(interaction.user.id)) return true;
    const key = `cooldown:${interaction.data.type}:${cmd.name}:${interaction.user.id}`;
    if (await Redis.set(key, "", "PX", String(cooldownFor(interaction.user.id, cmd.cooldown)), "NX") !== null) return true;
    const left = await Redis.pttl(key);
    await interaction.reply(ephemeral(t("common.checks.cooldown", `<t:${Math.ceil((Date.now() + Math.max(left, 0)) / 1000)}:R>`)));
    return false;
}

async function acknowledge(client: MaidBoye, cmd: AnyCommand, interaction: CommandInteraction, ephemeralUser: boolean, options: Record<string, unknown>): Promise<boolean> {
    let ack: AckResult | null = typeof cmd.ack === "function"
        ? await (cmd instanceof Command
                ? cmd.ack.call(client, interaction as never, options, ephemeralUser, cmd)
                : cmd.ack.call(client, interaction as never, ephemeralUser, cmd))
        : cmd.ack;
    // an ack function that returns nothing has done it itself
    if (typeof cmd.ack === "function" && ack === undefined) ack = "none";
    switch (ack) {
        case false: return false;
        case "none": return true;
        case "ephemeral": {
            await interaction.defer(MessageFlags.EPHEMERAL);
            return true;
        }
        case "ephemeral-user": {
            await interaction.defer(ephemeralUser ? MessageFlags.EPHEMERAL : undefined);
            return true;
        }
        default: {
            await interaction.defer();
            return true;
        }
    }
}

async function runCommand(client: MaidBoye, interaction: CommandInteraction): Promise<void> {
    const type = interaction.data.type as ApplicationCommandTypes.CHAT_INPUT | ApplicationCommandTypes.USER | ApplicationCommandTypes.MESSAGE;
    const typeName = { [ApplicationCommandTypes.CHAT_INPUT]: "Chat Input", [ApplicationCommandTypes.USER]: "User", [ApplicationCommandTypes.MESSAGE]: "Message" }[type];
    const args = type === ApplicationCommandTypes.CHAT_INPUT ? stringifyArguments(interaction) : null;
    getLogger("CommandHandler").info(`${typeName} command "${interaction.data.name}" ran by ${interaction.user.tag} (${interaction.user.id})${type === ApplicationCommandTypes.CHAT_INPUT ? ` with ${args === null ? "no arguments" : `the arguments "${args}"`}` : ""}`);
    const cmd = CommandHandler.getCommand(type, interaction.data.name);
    if (cmd === null) {
        await interaction.reply(ephemeral(t("common.checks.unknown")));
        return;
    }
    if (!await checkRestrictions(cmd, interaction) || !await checkPermissions(client, cmd, interaction) || !await checkCooldown(cmd, interaction)) return;

    const gConfig = cmd.doGuildLookup && inGuild(interaction) ? await GuildConfig.get(interaction.guildID) : null;
    const uConfig = cmd.doUserLookup ? await UserConfig.get(interaction.user.id) : null;
    const options = cmd instanceof Command ? await cmd.parseOptions.call(client, interaction as never, cmd as never) : {};
    const ephemeralUser = uConfig ? uConfig.preferences.ephemeral : await UserConfig.getEphemeral(interaction.user.id);
    if (!await acknowledge(client, cmd, interaction, ephemeralUser, options)) return;

    const run = cmd instanceof Command
        ? cmd.run.call(client, interaction as never, options, gConfig, uConfig, cmd)
        : cmd.run.call(client, interaction as never, gConfig, uConfig, cmd);
    // staff commands are recorded once they're done, so it can say if they failed
    const audited = inGuild(interaction) && isAudited(cmd, interaction);
    void run.then(() => false, async (err: unknown) => {
        await reportError(client, interaction, err, "command", [
            `Command: **${interaction.data.name}** (${typeName})`,
            ...type === ApplicationCommandTypes.CHAT_INPUT ? [`Arguments: ${args ?? "none"}`] : [],
        ]);
        return true;
    }).then(async (failed) => {
        if (audited) await recordAudit(client, interaction.guildID, interaction.member, commandAction(interaction), failed).catch((err: unknown) => {
            log.error(`Failed to record ${interaction.user.id}'s use of "${interaction.data.name}" in ${interaction.guildID}:`, err);
        });
        await afterEconomy(cmd.category, interaction);
    });
    if (type === ApplicationCommandTypes.CHAT_INPUT && inGuild(interaction)) await runLeveling(interaction);
}

async function checkOwner(interaction: ComponentInteraction | ModalSubmitInteraction, user: string | null): Promise<boolean> {
    if (user === null || user === interaction.user.id) return true;
    await interaction.reply(ephemeral(t("common.checks.notYours")));
    return false;
}

async function checkLocation(interaction: ComponentInteraction | ModalSubmitInteraction, location: ValidLocation): Promise<boolean> {
    if (location === ValidLocation.BOTH || (location === ValidLocation.GUILD) === inGuild(interaction)) return true;
    await interaction.reply(ephemeral(t("common.checks.location", location === ValidLocation.GUILD)));
    return false;
}

async function runComponent(client: MaidBoye, interaction: ComponentInteraction): Promise<void> {
    const data = await State.fullDecode(interaction.data.customID);
    if (!await checkOwner(interaction, data.user)) return;
    const handler = Handlers.getComponent(data.command, data.action);
    debug("interactions:components", `Handling component "${data.command ?? "null"}$${data.action}" for ${interaction.user.tag} (${interaction.user.id}) in ${interactionGuildName(interaction)}`);
    // mostly buttons left over from older versions
    if (handler === null) {
        await interaction.reply(ephemeral(t("common.checks.outdated")));
        return;
    }
    if (!await checkLocation(interaction, handler.location)) return;
    await handler.handle.call(client, interaction, data).catch(async (err: unknown) => reportError(client, interaction, err, "component", [
        `Command: **${data.command ?? "null"}**`,
        `Data: \`\`\`json\n${JSON.stringify(data, null, 2)}\`\`\``,
    ]));
    await afterEconomy(data.command === null ? undefined : CommandHandler.getCommand(ApplicationCommandTypes.CHAT_INPUT, data.command)?.category, interaction);
}

// achievements are checked after anything that could change someone's coins or items
async function afterEconomy(category: string | undefined, interaction: CommandInteraction | ComponentInteraction): Promise<void> {
    if (category !== "economy") return;
    await announceAchievements(interaction).catch((err: unknown) => {
        log.error(`Checking ${interaction.user.id}'s achievements failed:`, err);
    });
}

async function runModal(client: MaidBoye, interaction: ModalSubmitInteraction): Promise<void> {
    const data = await State.fullDecode(interaction.data.customID);
    if (!await checkOwner(interaction, data.user)) return;
    const values: Record<string, string | undefined> = {};
    for (const component of interaction.data.components.getComponents()) {
        if (component.type === ComponentTypes.TEXT_INPUT) values[component.customID] = component.value;
    }
    const handler = Handlers.getModal(data.command, data.action);
    debug("interactions:modals", `Handling modal "${data.command ?? "null"}$${data.action}" for ${interaction.user.tag} (${interaction.user.id}) in ${interactionGuildName(interaction)}`);
    // mostly modals left over from older versions
    if (handler === null) {
        await interaction.reply(ephemeral(t("common.checks.outdated")));
        return;
    }
    if (!await checkLocation(interaction, handler.location)) return;
    await handler.handle.call(client, interaction, values, data).catch(async (err: unknown) => reportError(client, interaction, err, "modal", [
        `Command: **${data.command ?? "null"}**`,
        `Data: \`\`\`json\n${JSON.stringify(data, null, 2)}\`\`\``,
    ]));
}

async function runAutocomplete(client: MaidBoye, interaction: AutocompleteInteraction): Promise<void> {
    const focused = interaction.data.options.getFocused(true);
    const handler = Handlers.getAutocomplete(interaction.data.name, focused.name);
    debug("interactions:autocomplete", `Handling autocomplete "${interaction.data.name}$${focused.name}" for ${interaction.user.tag} (${interaction.user.id}) in ${interactionGuildName(interaction)}`);
    if (handler === null) throw new Error(`No handler for the "${interaction.data.name}$${focused.name}" autocomplete`);
    if (handler.location === ValidLocation.GUILD && !inGuild(interaction)) {
        await interaction.result([]);
        return;
    }
    await handler.handle.call(client, interaction, focused).catch(async (err: unknown) => {
        if (err instanceof DiscordRESTError && err.code === (JSONErrorCodes.UNKNOWN_INTERACTION as number)) return;
        const code = await handleError(client, err, "autocomplete", [...where(interaction), `Command: **${interaction.data.name}**`, `Focused: **${focused.name}**`, `Value: **${String(focused.value)}**`].join("\n"));
        await interaction.result([{ name: tPlain("common.checks.autocompleteError", code), value: "invalid" }]).catch(() => null);
    });
}

export default defineEvent("interactionCreate", async function interactionCreate(interaction: AnyInteractionGateway) {
    track("INTERACTION", interaction.type, interaction.type === InteractionTypes.APPLICATION_COMMAND ? interaction.data.type : null);
    trackInteraction(interaction);
    switch (interaction.type) {
        case InteractionTypes.APPLICATION_COMMAND: return runCommand(this, interaction as unknown as CommandInteraction);
        case InteractionTypes.MESSAGE_COMPONENT: return runComponent(this, interaction as unknown as ComponentInteraction);
        case InteractionTypes.MODAL_SUBMIT: return runModal(this, interaction as unknown as ModalSubmitInteraction);
        case InteractionTypes.APPLICATION_COMMAND_AUTOCOMPLETE: return runAutocomplete(this, interaction as unknown as AutocompleteInteraction);
        default: return undefined;
    }
});
