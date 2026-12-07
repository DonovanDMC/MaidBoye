import { actionCommand } from "../../../util/cmd/Actions.ts";

export default actionCommand(import.meta.url, {
    name: "snowball",
    description: "Throw a snowball at someone",
    option: "The person to throw a snowball at, and any other spicy text you want~!",
    title: "Brrrr..",
    strings: (author, text) => [
        `${author} throws a snowball at ${text}!`,
    ],
});
