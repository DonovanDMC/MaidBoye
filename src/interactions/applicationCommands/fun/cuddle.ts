import { actionCommand } from "../../../util/cmd/Actions.ts";

export default actionCommand(import.meta.url, {
    name: "cuddle",
    description: "Cuddle someone ^w^",
    option: "The person to cuddle, and any other spicy text you want~!",
    title: "Aww!",
    image: { type: "reaction", reaction: "cuddle" },
    strings: (author, text) => [
        `${author} has cuddled ${text}!\nAren't they cute?`,
        `${author} sneaks up behind ${text}, and cuddles them\nIsn't that sweet?`,
    ],
});
