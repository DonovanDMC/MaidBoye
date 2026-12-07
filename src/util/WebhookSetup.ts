import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import {
    ComponentTypes,
    DiscordRESTError,
    type InteractionContent,
    JSONErrorCodes,
    MessageFlags,
    type MessageActionRow,
    TextInputStyles,
    type Webhook,
} from "oceanic.js";

import { ValidLocation, type ComponentInteraction, type ModalSubmitInteraction } from "./cmd/Command.ts";
import { Icons } from "./Constants.ts";
import { defineComponent, defineModal } from "./interactions/Handlers.ts";
import { replaceContent } from "./Messages.ts";
import { proxiedFetch, readBody } from "./req/Proxy.ts";
import State, { type BaseState } from "./State.ts";
import { validateURL } from "./Strings.ts";

import type MaidBoye from "../Client.ts";
import type GuildConfig from "../db/Models/GuildConfig.ts";

const MAX_WEBHOOKS = 15;
const MAX_AVATAR = 8 * 1024 * 1024;

export type WebhookExtra = Record<string, string | number>;
export type AfterWebhook = (this: MaidBoye, interaction: ComponentInteraction<ValidLocation.GUILD> | ModalSubmitInteraction<ValidLocation.GUILD>, channel: string, webhook: Webhook, extra: WebhookExtra) => Promise<InteractionContent>;

function withExtra(state: State, extra: WebhookExtra): State {
    for (const [key, value] of Object.entries(extra)) state.with(key, value);
    return state;
}

const STATE_KEYS = new Set(["action", "channel", "command", "id", "user"]);
function getExtra(state: BaseState & { channel: string }): WebhookExtra {
    return Object.fromEntries<string | number>(Object.entries(state).filter(([key]) => !STATE_KEYS.has(key)));
}

const SAVED = {
    modlog: { channel: "modlog_webhook_channel_id", managed: "MODLOG_WEBHOOK_MANAGED", reset: "resetModLog" },
    welcome: { channel: "welcome_webhook_channel_id", managed: "WELCOME_WEBHOOK_MANAGED", reset: "resetWelcome" },
} as const;

export async function checkSavedWebhook(client: MaidBoye, gConfig: GuildConfig, type: keyof typeof SAVED): Promise<boolean> {
    const { enabled, webhook } = gConfig[type];
    if (!enabled) return false;
    const { channel, managed, reset } = SAVED[type];
    if (!webhook?.id || !webhook.token) {
        await gConfig[reset]();
        return false;
    }
    let hook;
    try {
        hook = await client.rest.webhooks.get(webhook.id, webhook.token);
    } catch (err) {
        if (err instanceof DiscordRESTError && ([JSONErrorCodes.UNKNOWN_WEBHOOK, JSONErrorCodes.INVALID_WEBHOOK_TOKEN] as Array<number>).includes(err.code)) {
            await gConfig[reset]();
            return false;
        }
        // anything else could be temporary
        return true;
    }
    if (hook.applicationID !== client.user.id && webhook.managed) await gConfig.setSetting(managed, false);
    if (hook.channelID !== null && hook.channelID !== webhook.channelID) await gConfig.edit({ [channel]: hook.channelID });
    return true;
}

export async function webhookPicker(client: MaidBoye, user: string, command: string, channel: string, canManage: boolean, { extra = {}, prompt = `Please select an option for <#${channel}>.` }: { extra?: WebhookExtra; prompt?: string } = {}): Promise<InteractionContent | null> {
    let usable: Array<Webhook> = [], full = false;
    if (canManage) {
        const all = await client.rest.webhooks.getForChannel(channel);
        full = all.length >= MAX_WEBHOOKS;
        // other bots' webhooks don't come with a token
        usable = all.filter(hook => hook.name !== null && hook.token !== undefined);
    }
    if (full && usable.length === 0) return null;
    const components = new ComponentBuilder<MessageActionRow>()
        .addInteractionButton({ customID: withExtra(State.new(user, command, "create-webhook").with("channel", channel), extra).encode(), disabled: full, label: "Create Webhook", style: ButtonColors.BLURPLE });
    if (usable.length !== 0) {
        components.addSelectMenu({
            customID: withExtra(State.new(user, command, "select-webhook").with("channel", channel), extra).encode(),
            options: usable.slice(0, 25).map(hook => ({ label: hook.name!, value: hook.id })),
            placeholder: "Use an existing webhook",
            type: ComponentTypes.STRING_SELECT,
        });
    }
    return {
        content: `${prompt}${full ? `\nWebhook creation has been disabled because this channel has the maximum amount of webhooks (**${MAX_WEBHOOKS}**).` : ""}`,
        components: components.toJSON(),
    };
}

export function createWebhookComponent(command: string, defaults: string | ((interaction: ComponentInteraction<ValidLocation.GUILD>) => { avatar: string | null; name: string })): ReturnType<typeof defineComponent<ValidLocation.GUILD, { channel: string }>> {
    return defineComponent<ValidLocation.GUILD, { channel: string }>({
        command,
        action: "create-webhook",
        location: ValidLocation.GUILD,
        async handle(interaction, state) {
            const { name, avatar } = typeof defaults === "string" ? { name: defaults, avatar: null } : defaults(interaction);
            await interaction.createModal({
                customID: withExtra(State.new(interaction.user.id, command, "webhook").with("channel", state.channel), getExtra(state)).encode(),
                title: "Webhook",
                components: [
                    { type: ComponentTypes.LABEL, label: "Name", component: { type: ComponentTypes.TEXT_INPUT, customID: "name", maxLength: 32, minLength: 2, required: true, style: TextInputStyles.SHORT, value: name.slice(0, 32).padEnd(2, "_") } },
                    { type: ComponentTypes.LABEL, label: "Avatar URL", component: { type: ComponentTypes.TEXT_INPUT, customID: "avatar", required: false, style: TextInputStyles.SHORT, value: avatar ?? Icons.bot } },
                ],
            });
        },
    });
}

export function selectWebhookComponent(command: string, after: AfterWebhook): ReturnType<typeof defineComponent<ValidLocation.GUILD, { channel: string }>> {
    return defineComponent<ValidLocation.GUILD, { channel: string }>({
        command,
        action: "select-webhook",
        location: ValidLocation.GUILD,
        async handle(interaction, state) {
            const { channel } = state;
            const id = "values" in interaction.data ? interaction.data.values.getStrings()[0] : undefined;
            const webhook = id === undefined ? null : await this.rest.webhooks.get(id).catch(() => null);
            // the id comes from the client, so it has to be one of this channel's
            if (webhook?.guildID !== interaction.guildID || webhook.channelID !== channel || !webhook.token) {
                await interaction.editParent(replaceContent({ content: "H-hey! I couldn't use that webhook, try again.." }));
                return;
            }
            await interaction.editParent(replaceContent(await after.call(this, interaction, channel, webhook, getExtra(state))));
        },
    });
}

export function webhookModal(command: string, reason: string | ((extra: WebhookExtra) => string), after: AfterWebhook): ReturnType<typeof defineModal<ValidLocation.GUILD, { channel: string }>> {
    return defineModal<ValidLocation.GUILD, { channel: string }>({
        command,
        action: "webhook",
        location: ValidLocation.GUILD,
        async handle(interaction, values, state) {
            const { channel } = state;
            await interaction.deferUpdate();
            const fail = async (content: string): Promise<void> => {
                await interaction.createFollowup({ content, flags: MessageFlags.EPHEMERAL });
            };
            let avatar: Buffer | undefined;
            if (values.avatar) {
                if (!validateURL(values.avatar)) {
                    await fail("H-hey! That wasn't a valid url..");
                    return;
                }
                const response = await proxiedFetch(values.avatar).catch(() => null);
                if (response?.status !== 200 || !response.headers.get("content-type")?.startsWith("image/")) {
                    await response?.body?.cancel().catch(() => null);
                    await fail(`I-I couldn't get an image from "${values.avatar}".. (${response === null ? "the request failed" : `${response.status} ${response.headers.get("content-type") ?? "no content type"}`})`);
                    return;
                }
                const body = await readBody(response, MAX_AVATAR);
                if (body === null) {
                    await fail("H-hey! That image is too big, it can be 8MB at most..");
                    return;
                }
                avatar = body;
            }
            let webhook: Webhook;
            try {
                webhook = await this.rest.webhooks.create(channel, { name: values.name!, avatar, reason: `${typeof reason === "string" ? reason : reason(getExtra(state))} (${interaction.user.tag})` });
            } catch (err) {
                if (err instanceof DiscordRESTError && ([JSONErrorCodes.TOO_MANY_WEBHOOKS, JSONErrorCodes.TOO_MANY_GUILD_WEBHOOKS] as Array<number>).includes(err.code)) {
                    await fail(`H-hey! This channel has the maximum amount of webhooks (**${MAX_WEBHOOKS}**).`);
                    return;
                }
                throw err;
            }
            await interaction.editOriginal(replaceContent(await after.call(this, interaction, channel, webhook, getExtra(state))));
        },
    });
}
