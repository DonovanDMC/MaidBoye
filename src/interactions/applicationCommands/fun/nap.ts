import { actionCommand } from "../../../util/cmd/Actions.ts";

export default actionCommand(import.meta.url, {
    name: "nap",
    description: "Take a nap on someone",
    option: "The person to take a nap on, and any other spicy text you want~!",
    title: "Cuties~",
    strings: (author, text) => [
        `${author} decided to take a nap on ${text}.. ${text} might need a forklift for this one!`,
    ],
});
