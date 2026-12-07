import { ImageGenAPI } from "imgen";

import Config from "../../config/Config.ts";

const ImageGen = new ImageGenAPI({ apiKey: Config.imgenAPIKey ?? "", userAgent: Config.userAgent });
export default ImageGen;
