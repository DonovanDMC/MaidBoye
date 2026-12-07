import RateLimiter from "@yiffy/ratelimiter";

import Config from "../../config/Config.ts";

let limiter: RateLimiter | null | undefined;
// if the service is down, requests go out anyway. better than everything waiting on it
const getLimiter = (): RateLimiter | null => limiter ??= Config.rateLimiterURL === null ? null : new RateLimiter({ url: Config.rateLimiterURL, source: "maidboye", timeout: 2000, failOpen: true });

export async function limited<T>(host: string, fn: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    await getLimiter()?.wait(host, signal);
    return fn();
}
