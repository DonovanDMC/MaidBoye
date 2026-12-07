import Config from "../config/Config.ts";

export function createRedis(): Bun.RedisClient {
    return new Bun.RedisClient(Config.redisURL, { autoReconnect: true, maxRetries: 4_294_967_295, enableOfflineQueue: true, connectionTimeout: 2000 });
}

const Redis = createRedis();
export default Redis;

export type Command = [name: string, ...args: Array<string | number>];

// each command is its length, then its parts. lua runs all at once, so nothing gets between them
const MULTI_SCRIPT = `
local results = {}
local i = 1
while i <= #ARGV do
    local length = tonumber(ARGV[i])
    results[#results + 1] = redis.call(unpack(ARGV, i + 1, i + length))
    i = i + length + 1
end
return results`;

// bun's client doesn't have MULTI
export async function multi(commands: Array<Command>, client = Redis): Promise<Array<unknown>> {
    if (commands.length === 0) return [];
    const args = commands.flatMap(command => [String(command.length), ...command.map(String)]);
    return client.send("EVAL", [MULTI_SCRIPT, "0", ...args]) as Promise<Array<unknown>>;
}

export async function scanKeys(pattern: string, count = 2500, client = Redis): Promise<Array<string>> {
    const keys = new Set<string>();
    let cursor = "0";
    do {
        const [next, batch] = await client.scan(cursor, "MATCH", pattern, "COUNT", count);
        for (const key of batch) keys.add(key);
        cursor = next;
    } while (cursor !== "0");
    return [...keys];
}
