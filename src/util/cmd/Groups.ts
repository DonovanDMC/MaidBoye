import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type MessageActionRow, MessageFlags } from "oceanic.js";

import Redis from "../../db/Redis.ts";
import { emojis } from "../Constants.ts";
import { makeEmbed } from "../Embeds.ts";
import { type ComponentHandler, defineComponent } from "../interactions/Handlers.ts";
import { replaceContent } from "../Messages.ts";
import State from "../State.ts";

import Command, { ValidLocation } from "./Command.ts";

interface Group {
    description: string;
    emoji: string;
    joiner?: string;
    noun: string;
    option?: string;
    self?: string;
}

const GROUPS = {
    awoo: { noun: "howl", description: "Start a howl", emoji: emojis.custom.awoo },
    conga: { noun: "conga", description: "Start a conga with someone", emoji: emojis.custom.furdancing, joiner: "with", option: "The user to start a conga with", self: "H-hey! You can't start a conga with yourself.." },
    furpile: { noun: "furpile", description: "Start a furpile on someone", emoji: emojis.custom.furdancing, joiner: "on", option: "The user to flop start a furpile on", self: "H-hey! You can't start a furpile on yourself.." },
} satisfies Record<string, Group>;
export type GroupType = keyof typeof GROUPS;

const TTL = 86_400;
const title = (noun: string): string => noun[0]!.toUpperCase() + noun.slice(1);

function describe(group: Group, starter: string, secondary: string | null, members: Array<string>): string {
    const joined = members.filter(id => id !== starter && id !== secondary);
    const start = secondary === null ? 1 : 2;
    return [
        `${title(group.noun)} Started By: <@${starter}>${secondary === null ? "" : ` ${group.joiner!} <@${secondary}>`}`,
        `Current Furs: **${members.length}**`,
        group.emoji.repeat(Math.min(members.length, 10)),
        ...joined.map((id, i) => `<@${id}> joined a ${group.noun} with **${start + i}** furs`),
    ].join("\n");
}

export function groupCommand(file: string, type: GroupType): Command<{ user: string | null }, false, false, ValidLocation.GUILD> {
    const group: Group = GROUPS[type];
    const cmd = new Command(file, type)
        .setDescription(group.description)
        .setCooldown(3e3)
        .setValidLocation(ValidLocation.GUILD);
    if (group.option) cmd.addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user").setDescription(group.option).setRequired());
    return cmd
        .setOptionsParser(interaction => ({ user: interaction.data.options.getUserOption("user")?.value ?? null }))
        .setAck(async function (interaction, { user }) {
            if (user !== interaction.user.id) return "none";
            await interaction.reply({ content: group.self!, flags: MessageFlags.EPHEMERAL });
            return false;
        })
        .setExecutor(async function (interaction, { user }) {
            const key = `${type}:${interaction.channelID}:${interaction.user.id}`;
            const members = user === null ? [interaction.user.id] : [interaction.user.id, user];
            await interaction.reply({
                embeds: makeEmbed(true, interaction.user).setTitle(`Active ${title(group.noun)}`).setDescription(describe(group, interaction.user.id, user, members)).toJSON(true),
                components: new ComponentBuilder<MessageActionRow>()
                    .addInteractionButton({
                        customID: State.new(null, type, "join").with("starter", interaction.user.id).with("secondary", user).encode(),
                        emoji: ComponentBuilder.emojiToPartial(group.emoji, "custom"),
                        label: `Join ${title(group.noun)}`,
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
    const group: Group = GROUPS[type];
    return defineComponent<ValidLocation.GUILD, { secondary: string | null; starter: string }>({
        command: type,
        action: "join",
        location: ValidLocation.GUILD,
        async handle(interaction, { starter, secondary }) {
            const key = `${type}:${interaction.channelID}:${starter}`;
            if (!await Redis.exists(key)) {
                await Redis.del(`${key}:message`);
                await interaction.editParent(replaceContent({
                    embeds: makeEmbed().setTitle(`${title(group.noun)} Ended`).setDescription(interaction.message.embeds[0]?.description ?? "").toJSON(true),
                }));
                return;
            }
            // 0 if they were already in it, which also stops two clicks at once both counting
            if (await Redis.sadd(key, interaction.user.id) === 0) {
                await interaction.reply({ content: `You are already in this ${group.noun}!`, flags: MessageFlags.EPHEMERAL });
                return;
            }
            const members = await Redis.smembers(key);
            await interaction.editParent({
                embeds: makeEmbed(true, undefined, interaction.message.embeds[0]).setDescription(describe(group, starter, secondary ?? null, members)).toJSON(true),
            });
        },
    });
}
