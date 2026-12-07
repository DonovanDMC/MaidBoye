import E6 from "e621";

import Config from "../../config/Config.ts";

const E621 = new E6({ authUser: Config.e621.user ?? undefined, authKey: Config.e621.apiKey ?? undefined, userAgent: Config.userAgent });
export default E621;
