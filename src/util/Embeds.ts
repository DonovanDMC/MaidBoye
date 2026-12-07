import { EmbedBuilder } from "@oceanicjs/builders";
import { Member, User, type EmbedOptions } from "oceanic.js";

import { Colors, Icons } from "./Constants.ts";

export function makeEmbed(defaults = false, author?: User | Member, json?: EmbedOptions): EmbedBuilder {
    const embed = json ? EmbedBuilder.loadFromJSON(json) : new EmbedBuilder();
    if (defaults) embed.setColor(Colors.bot).setTimestamp("now").setFooter("UwU", Icons.bot);
    if (author instanceof User || author instanceof Member) embed.setAuthor(author.tag, author.avatarURL());
    return embed;
}
