import { defineAutocomplete } from "../../../util/interactions/Handlers.ts";
import E621 from "../../../util/req/E621.ts";
import { limited } from "../../../util/req/RateLimit.ts";

// discord allows 25 choices, of up to 100 characters
const MAX_LENGTH = 100;

export default defineAutocomplete({
    command: "e621",
    option: "tags",
    async handle(interaction, focused) {
        const value = String(focused.value);
        const tags = value.split(" ");
        const current = tags.at(-1) ?? "";
        if (current.length < 3) {
            await interaction.result(value === "" ? [{ name: "(NONE)", value: "" }] : [{ name: value.slice(0, MAX_LENGTH), value: value.slice(0, MAX_LENGTH) }]);
            return;
        }
        const before = tags.slice(0, -1).join(" ");
        const suggestions = await limited("e621.net", async () => E621.tags.autocomplete(current), AbortSignal.timeout(2000)).catch(() => []);
        const choices = [value, ...suggestions.map(tag => `${before} ${tag.name}`.trim())]
            .filter(choice => choice.length <= MAX_LENGTH)
            .slice(0, 25);
        await interaction.result(choices.map(choice => ({ name: choice, value: choice })));
    },
});
