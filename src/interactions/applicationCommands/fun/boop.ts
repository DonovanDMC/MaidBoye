import { actionCommand } from "../../../util/cmd/Actions.ts";
import Yiffy from "../../../util/req/Yiffy.ts";

export default actionCommand(import.meta.url, {
    name: "boop",
    image: { type: "yiffy", get: async () => Yiffy.images.furry.boop() },
});
