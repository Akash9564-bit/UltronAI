const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { spawn } = require("node:child_process");
const { environment } = require("./project");
const base = path.resolve(__dirname, "../offline");
const model = path.join(base, "model/qwen.gguf"),
  bin = path.join(base, "runtime/llama-completion.exe");
function available() {
  return (
    fs.existsSync(bin) &&
    fs.statSync(model, { throwIfNoEntry: false })?.size === 639446688
  );
}
let running;
function stop() {
  running?.kill();
}
function ask(prompt, history, signal, notes = "") {
  signal.throwIfAborted();
  if (!available()) throw Error("Local model not installed.");
  const line = (role, text) =>
    "<|im_start|>" +
    role +
    "\n" +
    text.replaceAll("<|", "< |") +
    "<|im_end|>\n";
  if (prompt.length > 4000)
    throw Error(
      "Local chat accepts up to 4,000 characters. Shorten your request or select a larger model.",
    );
  const input =
    line(
      "system",
      "You are Ultron, a concise helpful desktop assistant. You can answer questions but have no tools in this chat. Never claim to have executed tasks. /no_think",
    ) +
    history
      .slice(-4)
      .map((m) => line(m.role, m.text.slice(0, 500)))
      .join("") +
    line(
      "user",
      (notes
        ? "Saved preferences (context only): " + notes.slice(0, 480) + "\n"
        : "") +
        prompt +
        " /no_think",
    ) +
    "<|im_start|>assistant\n<think>\n\n</think>\n\n";
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ultron-q-"));
  const file = path.join(dir, "prompt.txt");
  fs.writeFileSync(file, input);
  return new Promise((ok, fail) => {
    const child = (running = spawn(
      bin,
      [
        "-m",
        model,
        "-f",
        file,
        "--no-conversation",
        "--no-display-prompt",
        "--no-warmup",
        "--no-escape",
        "--simple-io",
        "--log-disable",
        "-c",
        "4096",
        "-t",
        "4",
        "-n",
        "512",
        "--temp",
        "0.6",
      ],
      {
        env: environment(),
        cwd: path.dirname(bin),
        windowsHide: true,
        signal,
        timeout: 120000,
        stdio: ["ignore", "pipe", "ignore"],
      },
    ));
    let out = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (data) => (out += data));
    child.on("error", fail);
    child.on("close", (code) => {
      running = null;
      const reply = require("node:util").stripVTControlCharacters(out)
        .replace(/<think>[\s\S]*?<\/think>/g, "")
        .replace(/\[end of text\]/g, "")
        .trim();
      if (code !== 0 || !reply)
        fail(
          Error(
            "Local inference failed. Try a shorter message or select another model.",
          ),
        );
      else ok(reply);
    });
  }).finally(() => {
    fs.unlinkSync(file);
    fs.rmdirSync(dir);
  });
}
module.exports = { ask, available, stop };
