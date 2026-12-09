import Redis from "../../../db/Redis.ts";
import { t } from "../../../i18n/index.ts";
import Command from "../../../util/cmd/Command.ts";
import { emojis } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { dayKey } from "../../../util/GuildCleanup.ts";
import { SessionID } from "../../../util/Stats.ts";

const dot = emojis.default.dot;
// see keysFor in src/util/Stats.ts
const COUNTERS = {
    chatInput: "interactions:APPLICATION_COMMAND:CHAT_INPUT",
    user: "interactions:APPLICATION_COMMAND:USER",
    message: "interactions:APPLICATION_COMMAND:MESSAGE",
    components: "interactions:MESSAGE_COMPONENT",
    modals: "interactions:MODAL_SUBMIT",
    autocomplete: "interactions:APPLICATION_COMMAND_AUTOCOMPLETE",
    events: "gateway:0",
} as const;
type Counter = keyof typeof COUNTERS;

const format = (value: string | null): string => Number(value ?? 0).toLocaleString("en-US");

export default new Command(import.meta.url, "stats")
    .setAck("ephemeral-user")
    .setCooldown(3e3)
    .setExecutor(async function (interaction) {
        const names = Object.keys(COUNTERS) as Array<Counter>;
        const day = dayKey();
        const values = await Redis.mget(
            ...names.flatMap(name => [`stats:${COUNTERS[name]}`, `stats:session-${SessionID}:${COUNTERS[name]}`]),
            `guilds:daily:${day}:joined`, `guilds:daily:${day}:left`, "guilds:joined", "guilds:left", "invites",
        );
        const [joinedToday, leftToday, joined, left, invites] = values.slice(names.length * 2);
        const line = (name: Counter, i: number): string => `${dot} ${t(`commands.stats.labels.${name}`)}: **${format(values[i * 2]!)}** (${t("commands.stats.session", format(values[i * 2 + 1]!))})`;
        await interaction.reply({
            embeds: makeEmbed(true, interaction.user)
                .setTitle(t("commands.stats.title"))
                .setDescription([
                    `**${t("commands.stats.headings.commands")}**:`,
                    ...(["chatInput", "user", "message"] as const).map(name => line(name, names.indexOf(name))),
                    "",
                    `**${t("commands.stats.headings.interactions")}**:`,
                    ...(["components", "modals", "autocomplete"] as const).map(name => line(name, names.indexOf(name))),
                    "",
                    `**${t("commands.stats.headings.gateway")}**:`,
                    line("events", names.indexOf("events")),
                    "",
                    `**${t("commands.stats.headings.servers")}**:`,
                    `${dot} ${t("commands.stats.labels.today")}: **+${format(joinedToday!)}** / **-${format(leftToday!)}**`,
                    `${dot} ${t("commands.stats.labels.allTime")}: **+${format(joined!)}** / **-${format(left!)}**`,
                    `${dot} ${t("commands.stats.labels.invites")}: **${format(invites!)}**`,
                ].join("\n"))
                .toJSON(true),
        });
    });
