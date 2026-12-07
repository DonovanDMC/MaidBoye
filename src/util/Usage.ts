import { availableParallelism } from "node:os";

const INTERVAL = 10_000;
let last = { cpu: process.cpuUsage(), time: performance.now() };
let percent = 0;
setInterval(() => {
    const cpu = process.cpuUsage(), time = performance.now();
    const used = (cpu.user - last.cpu.user + cpu.system - last.cpu.system) / 1000;
    percent = Math.round(used / ((time - last.time) * availableParallelism()) * 1000) / 10;
    last = { cpu, time };
}, INTERVAL).unref();

export function cpuUsage(): number {
    return percent;
}
