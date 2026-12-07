import { actionCommand } from "../../../util/cmd/Actions.ts";

export default actionCommand(import.meta.url, {
    name: "poke",
    description: "poke someone",
    option: "The person to poke, and any other spicy text you want~!",
    title: "Poke!",
    strings: (author, text) => [
        `${author} pokes ${text}\nDon't make them mad..`,
    ],
});
