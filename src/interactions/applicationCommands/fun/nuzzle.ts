import { actionCommand } from "../../../util/cmd/Actions.ts";

export default actionCommand(import.meta.url, {
    name: "nuzzle",
    description: "nuzzle up on someone",
    option: "The person to nuzzle, and any other spicy text you want~!",
    title: "Nuzzle~",
    strings: (author, text) => [
        `${author} nuzzles up against ${text}~`,
        `${author} snuggles their face into ${text}'s fur, how cute!`,
        `${author} gives ${text} a soft little nuzzle uwu`,
    ],
});
