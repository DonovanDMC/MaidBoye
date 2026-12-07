import { actionCommand } from "../../../util/cmd/Actions.ts";

export default actionCommand(import.meta.url, {
    name: "kiss",
    description: "Kiss someone >w>",
    option: "The person to kiss, and any other spicy text you want~!",
    title: "Smooch!",
    image: { type: "reaction", reaction: "kiss" },
    strings: (author, text) => [
        `${author} kisses ${text}, how cute!`,
    ],
});
