import CheweyBotAPI from "cheweyapi";

import Config from "../../config/Config.ts";

let client: CheweyBotAPI | undefined;
export default function cheweyAPI(): CheweyBotAPI {
    if (Config.cheweyAPIKey === null) throw new Error("The cheweyapi key (MAIDBOYE_CHEWEY_API_KEY) isn't set");
    return client ??= new CheweyBotAPI(Config.cheweyAPIKey, Config.userAgent);
}
