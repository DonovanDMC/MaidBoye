import { DiscordRESTError, JSONErrorCodes } from "oceanic.js";

import { t } from "../../i18n/index.ts";
import { Colors } from "../Constants.ts";
import { makeEmbed } from "../Embeds.ts";
import { getLogger } from "../Logger.ts";

import type MaidBoye from "../../Client.ts";

export interface WebhookEntry {
    channelID: string;
    guildID: string;
    id: string;
    webhook: { id: string; token: string };
}

interface Options<T extends WebhookEntry> {
    describe: (entry: T) => string;
    disable: (entry: T, gone: boolean) => Promise<unknown>;
    name: string;
    title: string;
    total: number;
    window: number;
}

export default class WebhookFailures<T extends WebhookEntry> {
    private failures = new Map<string, { amount: number; expires: number }>();
    private options: Options<T>;
    constructor(options: Options<T>) {
        this.options = options;
    }

    async tick(client: MaidBoye, entry: T, gone = false): Promise<number> {
        const { describe, disable, name, title, total, window } = this.options;
        const now = Date.now();
        for (const [id, { expires }] of this.failures) {
            if (expires <= now) this.failures.delete(id);
        }
        getLogger(name).warn(`Failure for ${describe(entry)} (webhook: ${entry.webhook.id}, channel: ${entry.channelID}, guild: ${entry.guildID})`);
        const current = this.failures.get(entry.id);
        if (current === undefined && !gone) {
            this.failures.set(entry.id, { amount: 1, expires: now + window });
            return 1;
        }
        const amount = gone ? total : current!.amount + 1;
        if (amount < total) {
            this.failures.set(entry.id, { amount, expires: now + window });
            return amount;
        }
        const hook = await client.rest.webhooks.get(entry.webhook.id, entry.webhook.token).catch(() => null);
        if (hook !== null) {
            this.failures.set(entry.id, { amount, expires: current?.expires ?? now + window });
            return total;
        }
        this.failures.delete(entry.id);
        const channel = await client.getGuildChannel(entry.channelID);
        if (channel !== null && "createMessage" in channel) {
            await channel.createMessage({
                embeds: [makeEmbed().setTitle(title).setDescription(t(gone ? "common.webhookDeleted" : "common.repeatedFailures", describe(entry))).setColor(Colors.red).toJSON()],
            }).catch(() => null);
        }
        await disable(entry, gone);
        return 0;
    }
}

const GONE = new Set<number>([JSONErrorCodes.UNKNOWN_WEBHOOK, JSONErrorCodes.INVALID_WEBHOOK_TOKEN]);
export function isGone(err: unknown): boolean {
    return err instanceof DiscordRESTError && GONE.has(err.code);
}
