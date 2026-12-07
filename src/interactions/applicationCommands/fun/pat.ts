import { actionCommand } from "../../../util/cmd/Actions.ts";

export default actionCommand(import.meta.url, {
    name: "pat",
    description: "pat someone's head",
    option: "The person to pat, and any other spicy text you want~!",
    title: "Pat Pat",
    strings: (author, text) => [
        `${author} pats ${text} on the head for being a good boi`,
        `${author} gently pats ${text}`,
    ],
});
