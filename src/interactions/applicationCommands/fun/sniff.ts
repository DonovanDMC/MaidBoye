import { actionCommand } from "../../../util/cmd/Actions.ts";

export default actionCommand(import.meta.url, {
    name: "sniff",
    description: "sniff someone",
    option: "The person to sniff, and any other spicy text you want~!",
    title: "Sniff",
    strings: (author, text) => [
        `${author} sniffs ${text}\nMaybe they smell good..?`,
    ],
});
