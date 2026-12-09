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

import StoredWebhook from "../db/Models/Webhook.ts";
import { t } from "../i18n/index.ts";

import { ValidLocation, type ComponentInteraction, type ModalSubmitInteraction } from "./cmd/Command.ts";
import { Icons } from "./Constants.ts";
import { defineComponent, defineModal } from "./interactions/Handlers.ts";
import { replaceContent } from "./Messages.ts";
import { proxiedFetch, readBody } from "./req/Proxy.ts";
import { audit } from "./StaffAudit.ts";
import State, { type BaseState } from "./State.ts";
import { validateURL } from "./Strings.ts";

import type MaidBoye from "../Client.ts";
import type GuildConfig from "../db/Models/GuildConfig.ts";

export const MAX_WEBHOOKS = 15;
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

const RESET = { modlog: "resetModLog", welcome: "resetWelcome" } as const;

/** Makes sure the modlog or welcome webhook still works, and turns it off if it was deleted */
export async function checkSavedWebhook(client: MaidBoye, gConfig: GuildConfig, type: keyof typeof RESET): Promise<StoredWebhook | null> {
    const { enabled, webhookID } = gConfig[type];
    if (!enabled) return null;
    const webhook = webhookID === null ? null : await StoredWebhook.get(webhookID);
    if (webhook === null) {
        await gConfig[RESET[type]](client);
        return null;
    }
    let hook;
    try {
        hook = await client.rest.webhooks.get(webhook.id, webhook.token);
    } catch (err) {
        if (err instanceof DiscordRESTError && ([JSONErrorCodes.UNKNOWN_WEBHOOK, JSONErrorCodes.INVALID_WEBHOOK_TOKEN] as Array<number>).includes(err.code)) {
            await gConfig[RESET[type]](client);
            return null;
        }
        // anything else could be temporary
        return webhook;
    }
    if (hook.applicationID !== client.user.id && webhook.managed) await StoredWebhook.setManaged(webhook.id, false);
    if (hook.channelID !== null && hook.channelID !== webhook.channelID) await webhook.setChannel(hook.channelID);
    return webhook;
}

export async function webhookPicker(client: MaidBoye, user: string, command: string, channel: string, canManage: boolean, { extra = {}, prompt = t("webhooks.prompt", channel) }: { extra?: WebhookExtra; prompt?: string } = {}): Promise<InteractionContent | null> {
    let usable: Array<Webhook> = [], full = false;
    if (canManage) {
        const all = await client.rest.webhooks.getForChannel(channel);
        full = all.length >= MAX_WEBHOOKS;
        // other bots' webhooks don't come with a token
        usable = all.filter(hook => hook.name !== null && hook.token !== undefined);
    }
    if (full && usable.length === 0) return null;
    const components = new ComponentBuilder<MessageActionRow>()
        .addInteractionButton({ customID: withExtra(State.new(user, command, "create-webhook").with("channel", channel), extra).encode(), disabled: full, label: t("webhooks.create"), style: ButtonColors.BLURPLE });
    if (usable.length !== 0) {
        components.addSelectMenu({
            customID: withExtra(State.new(user, command, "select-webhook").with("channel", channel), extra).encode(),
            options: usable.slice(0, 25).map(hook => ({ label: hook.name!, value: hook.id })),
            placeholder: t("webhooks.existing"),
            type: ComponentTypes.STRING_SELECT,
        });
    }
    return {
        content: prompt + (full ? t("webhooks.full", MAX_WEBHOOKS) : ""),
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
                title: t("webhooks.modalTitle"),
                components: [
                    { type: ComponentTypes.LABEL, label: t("webhooks.name"), component: { type: ComponentTypes.TEXT_INPUT, customID: "name", maxLength: 32, minLength: 2, required: true, style: TextInputStyles.SHORT, value: name.slice(0, 32).padEnd(2, "_") } },
                    { type: ComponentTypes.LABEL, label: t("webhooks.avatar"), component: { type: ComponentTypes.TEXT_INPUT, customID: "avatar", required: false, style: TextInputStyles.SHORT, value: avatar ?? Icons.bot } },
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
                await interaction.editParent(replaceContent({ content: t("webhooks.unusable") }));
                return;
            }
            await StoredWebhook.save(webhook, false);
            await interaction.editParent(replaceContent(await after.call(this, interaction, channel, webhook, getExtra(state))));
            await audit(this, interaction, { type: "webhook", command, channel });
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
                    await fail(t("webhooks.badURL"));
                    return;
                }
                const response = await proxiedFetch(values.avatar).catch(() => null);
                if (response?.status !== 200 || !response.headers.get("content-type")?.startsWith("image/")) {
                    await response?.body?.cancel().catch(() => null);
                    await fail(t("webhooks.noImage", values.avatar, response === null ? t("webhooks.requestFailed") : `${response.status} ${response.headers.get("content-type") ?? t("webhooks.noContentType")}`));
                    return;
                }
                const body = await readBody(response, MAX_AVATAR);
                if (body === null) {
                    await fail(t("webhooks.tooBig"));
                    return;
                }
                avatar = body;
            }
            let webhook: Webhook;
            try {
                webhook = await this.rest.webhooks.create(channel, { name: values.name!, avatar, reason: `${typeof reason === "string" ? reason : reason(getExtra(state))} (${interaction.user.tag})` });
            } catch (err) {
                if (err instanceof DiscordRESTError && ([JSONErrorCodes.TOO_MANY_WEBHOOKS, JSONErrorCodes.TOO_MANY_GUILD_WEBHOOKS] as Array<number>).includes(err.code)) {
                    await fail(t("webhooks.noRoomShort", MAX_WEBHOOKS));
                    return;
                }
                throw err;
            }
            await StoredWebhook.save(webhook, true);
            await interaction.editOriginal(replaceContent(await after.call(this, interaction, channel, webhook, getExtra(state))));
            await audit(this, interaction, { type: "webhook", command, channel });
        },
    });
}
