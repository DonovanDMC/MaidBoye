import YiffyAPI from "yiffy";

import Config from "../../config/Config.ts";

const Yiffy = new YiffyAPI({ apiKey: Config.yiffyAPIKey ?? "", userAgent: Config.userAgent });
export default Yiffy;
