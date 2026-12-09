import config from "@uwu-codes/eslint-config/bun";
import { defineConfig } from "eslint/config";

export default defineConfig(config, {
    // the old code until it's ported, and the docker volumes
    ignores: ["data/**"],
}, {
    files: ["src/db/DB.ts"],
    rules: {
        "unicorn/filename-case": "off",
    },
}, {
    // <version>_<name>, like the migrations
    files: ["db/fixes/**"],
    rules: {
        "unicorn/filename-case": "off",
    },
});
