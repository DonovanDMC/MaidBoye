import { actionCommand } from "../../../util/cmd/Actions.ts";

export default actionCommand(import.meta.url, {
    name: "hug",
    description: "Hug someone",
    option: "The person to hug, and any other spicy text you want~!",
    title: "<3",
    image: { type: "reaction", reaction: "hug" },
    strings: (author, text) => [
        `${author} sneaks up behind ${text}, and when they aren't looking, tackles them from behind in the biggest hug ever!`,
        `${author} gently wraps their arms around ${text}, giving them a big warm hug!`,
    ],
});
