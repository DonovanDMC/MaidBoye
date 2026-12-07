import { actionCommand } from "../../../util/cmd/Actions.ts";

export default actionCommand(import.meta.url, {
    name: "dictionary",
    description: "Throw the dictionary at someone",
    option: "The person to throw a dictionary at, and any other spicy text you want~!",
    title: "Bap!",
    strings: (author, text) => [
        `${author} throws a dictionary at ${text} screaming "KNOWLEDGE"!`,
        `${author} drops some knowledge on ${text}, with their dictionary!`,
        `${author} drops their entire English folder onto ${text}, it seems to have flattened them!`,
    ],
});
