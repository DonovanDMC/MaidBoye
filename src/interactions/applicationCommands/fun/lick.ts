import { actionCommand } from "../../../util/cmd/Actions.ts";

export default actionCommand(import.meta.url, {
    name: "lick",
    description: "Lick someone~",
    option: "The person to lick, and any other spicy text you want~!",
    title: "<3",
    image: { type: "reaction", reaction: "lick" },
    strings: (author, text) => [
        `${author} licks ${text}\nUwU`,
        `${author} decides to make ${text}'s fur a little slimy...`,
    ],
});
