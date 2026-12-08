import { actionCommand } from "../../../util/cmd/Actions.ts";

export default actionCommand(import.meta.url, {
    name: "cuddle",
    image: { type: "reaction", reaction: "cuddle" },
});
