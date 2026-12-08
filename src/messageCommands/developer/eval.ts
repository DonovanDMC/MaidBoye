import { runEval } from "../../util/Eval.ts";
import { defineMessageCommand } from "../../util/MessageCommands.ts";

export default defineMessageCommand({
    name: "eval",
    usage: "eval [-d] [-s] [-r] <code>",
    async run(msg, _args, input) {
        if (input !== "") await runEval(this, msg, input);
    },
});
