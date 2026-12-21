const os = require("node:os");
const { windows } = require("./windows");
function times() {
  return os
    .cpus()
    .reduce(
      ([idle, total], c) => [
        idle + c.times.idle,
        total + Object.values(c.times).reduce((a, b) => a + b, 0),
      ],
      [0, 0],
    );
}
let last = times(),
  gpu = null;
function sample() {
  const now = times();
  const cpu = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        100 * (1 - (now[0] - last[0]) / Math.max(1, now[1] - last[1])),
      ),
    ),
  );
  last = now;
  return {
    cpu,
    ram: Math.round(100 * (1 - os.freemem() / os.totalmem())),
    gpu,
    total: (os.totalmem() / 2 ** 30).toFixed(1),
    model: os.cpus()[0].model,
    uptime: os.uptime(),
  };
}
function monitor(callback) {
  let busy = false;
  const update = async () => {
    if (busy) return;
    busy = true;
    try {
      gpu = (await windows({ mode: "gpu" })) ?? null;
    } catch {
      gpu = null;
    } finally {
      busy = false;
    }
  };
  update();
  const slow = setInterval(update, 9500),
    fast = setInterval(() => callback(sample()), 1500);
  return () => {
    clearInterval(slow);
    clearInterval(fast);
  };
}
module.exports = { sample, monitor };
