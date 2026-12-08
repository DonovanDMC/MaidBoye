import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type MessageActionRow, MessageFlags } from "oceanic.js";

import Redis from "../../db/Redis.ts";
import { t } from "../../i18n/index.ts";
import { emojis } from "../Constants.ts";
import { makeEmbed } from "../Embeds.ts";
import { type ComponentHandler, defineComponent } from "../interactions/Handlers.ts";
import { replaceContent } from "../Messages.ts";
import State from "../State.ts";

import Command, { ValidLocation } from "./Command.ts";

const GROUPS = {
    awoo: { emoji: emojis.custom.awoo, option: false },
    conga: { emoji: emojis.custom.furdancing, option: true },
    furpile: { emoji: emojis.custom.furdancing, option: true },
} satisfies Record<string, { emoji: string; option: boolean }>;
export type GroupType = keyof typeof GROUPS;

const TTL = 86_400;
function describe(type: GroupType, starter: string, secondary: string | null, members: Array<string>): string {
    const joined = members.filter(id => id !== starter && id !== secondary);
    const start = secondary === null ? 1 : 2;
    return [
        t(`commands.${type}.startedBy`, starter, secondary),
        t(`commands.${type}.count`, members.length),
        GROUPS[type].emoji.repeat(Math.min(members.length, 10)),
        ...joined.map((id, i) => t(`commands.${type}.joined`, id, start + i)),
    ].join("\n");
}

export function groupCommand(file: string, type: GroupType): Command<{ user: string | null }, false, false, ValidLocation.GUILD> {
    const group = GROUPS[type];
    const cmd = new Command(file, type)
        .setCooldown(3e3)
        .setValidLocation(ValidLocation.GUILD);
    if (group.option) cmd.addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setRequired());
    return cmd
        .setOptionsParser(interaction => ({ user: interaction.data.options.getUserOption("user")?.value ?? null }))
        .setAck(async function (interaction, { user }) {
            if (user !== interaction.user.id) return "none";
            await interaction.reply({ content: t(`commands.${type as "conga" | "furpile"}.self`), flags: MessageFlags.EPHEMERAL });
            return false;
        })
        .setExecutor(async function (interaction, { user }) {
            const key = `${type}:${interaction.channelID}:${interaction.user.id}`;
            const members = user === null ? [interaction.user.id] : [interaction.user.id, user];
            await interaction.reply({
                embeds: makeEmbed(true, interaction.user).setTitle(t(`commands.${type}.title`)).setDescription(describe(type, interaction.user.id, user, members)).toJSON(true),
                components: new ComponentBuilder<MessageActionRow>()
                    .addInteractionButton({
                        customID: State.new(null, type, "join").with("starter", interaction.user.id).with("secondary", user).encode(),
                        emoji: ComponentBuilder.emojiToPartial(group.emoji, "custom"),
                        label: t(`commands.${type}.join`),
                        style: ButtonColors.BLURPLE,
                    })
                    .toJSON(),
            });
            const message = await interaction.getOriginal();
            await Redis.del(key);
            await Redis.sadd(key, ...members);
            await Promise.all([Redis.expire(key, TTL), Redis.set(`${key}:message`, message.id, "EX", String(TTL))]);
        });
}

export function groupComponent(type: GroupType): ComponentHandler<ValidLocation.GUILD, { secondary: string | null; starter: string }> {
    return defineComponent<ValidLocation.GUILD, { secondary: string | null; starter: string }>({
        command: type,
        action: "join",
        location: ValidLocation.GUILD,
        async handle(interaction, { starter, secondary }) {
            const key = `${type}:${interaction.channelID}:${starter}`;
            if (!await Redis.exists(key)) {
                await Redis.del(`${key}:message`);
                await interaction.editParent(replaceContent({
                    embeds: makeEmbed().setTitle(t(`commands.${type}.ended`)).setDescription(interaction.message.embeds[0]?.description ?? "").toJSON(true),
                }));
                return;
            }
            // 0 if they were already in it, which also stops two clicks at once both counting
            if (await Redis.sadd(key, interaction.user.id) === 0) {
                await interaction.reply({ content: t(`commands.${type}.alreadyIn`), flags: MessageFlags.EPHEMERAL });
                return;
            }
            const members = await Redis.smembers(key);
            await interaction.editParent({
                embeds: makeEmbed(true, undefined, interaction.message.embeds[0]).setDescription(describe(type, starter, secondary ?? null, members)).toJSON(true),
            });
        },
    });
}
