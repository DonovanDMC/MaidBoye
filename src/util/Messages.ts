import type { InteractionContent } from "oceanic.js";

export function replaceContent(content: InteractionContent): InteractionContent {
    return { components: [], content: "", embeds: [], ...content };
}
