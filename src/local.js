const { local, spoken } = require("../vendor/opensky/commands");
const {
  translateCommand,
  splitCommand,
  search,
} = require("../vendor/jiwa/jiwa-commands");
const { romanize } = require("../vendor/jiwa/hinglish");
const { calculation } = require("../vendor/jiwa/voice-math");
function parse(raw) {
  const text = raw.trim().replace(/^(?:hey\s+)?ultron[ ,]+/i, "");
  const line = translateCommand(text, "win32");
  const plain = spoken(line);
  let m;
  if ((m = /^run routine (.+)$/i.exec(text)))
    return { tool: "routine", name: m[1] };
  if (/^(help|commands|what can you do)$/.test(plain)) return { tool: "help" };
  if (
    /^(?:hi|hey|hello|namaste|good morning|good evening)(?: ultron)?$/.test(
      plain,
    )
  )
    return { tool: "hello" };
  if (
    /^(?:system (?:status|report|health|stats)|diagnostics|check system|system check|cpu usage|ram usage)$/.test(
      plain,
    )
  )
    return { tool: "status" };
  if (
    /^(?:(?:what(?:'s| is) the |current |show )?(?:date|time)|what time is it)$/.test(
      plain,
    )
  )
    return { tool: "time" };
  if ((m = /^remember(?: that)? (.+)$/is.exec(text)))
    return { tool: "remember", text: m[1] };
  if (
    (m =
      /^(?:recall|show memory|what do you remember)(?: about)?(?: (.+))?$/i.exec(
        plain,
      ))
  )
    return { tool: "recall", query: m[1] };
  if (
    /^(?:list (?:project )?files|project overview|inspect project)$/.test(plain)
  )
    return { tool: "list" };
  if (
    (m =
      /^(?:create|new) (node|python|web) (?:project |app )?(?:called |named )?([a-z0-9_-]+)$/i.exec(
        text,
      ))
  )
    return { tool: "starter", kind: m[1].toLowerCase(), name: m[2] };
  if ((m = /^run (?:(node|python) )?tests$/.exec(plain)))
    return { tool: "test", kind: m[1] };
  if ((m = /^(?:read file|show file) (.+)$/i.exec(text)))
    return { tool: "read", file: m[1] };
  if (
    (m =
      /^(?:write|create) file ([^\n]+?) (?:with|containing) ([\s\S]+)$/i.exec(
        text,
      ))
  )
    return { tool: "write", file: m[1], text: m[2] };
  if ((m = /^find (?:files?|filename) (.+)$/i.exec(text)))
    return { tool: "find", query: m[1] };
  if ((m = /^(?:open|read|summarize) (https:\/\/\S+)$/i.exec(text)))
    return { tool: /^open /i.test(text) ? "browse" : "page", url: m[1] };
  if (
    (m = /^search (?:the web for |for )?(.+)$/i.exec(text)) &&
    !/youtube|google/i.test(text)
  )
    return {
      tool: "browse",
      url: "https://www.google.com/search?q=" + encodeURIComponent(m[1]),
    };
  if ((m = /^(minimize|maximize|restore) (.+)$/i.exec(plain)))
    return { tool: "window", op: m[1], title: m[2] };
  const math = calculation(line.toLowerCase());
  if (math)
    return {
      tool: "math",
      answer: math.message || math.expression + " = " + math.result,
    };
  const url = search(line);
  if (url && url !== "query") return { tool: "browse", url };
  const cmd =
    local(line, "auto", "win32") || local(romanize(line), "auto", "win32");
  if (cmd?.action === "open") return { tool: "open", name: cmd.text };
  if (["type", "press", "scroll", "click"].includes(cmd?.action))
    return { tool: "target", ...cmd };
  const parts = splitCommand(text);
  if (parts.length === 2 && text.length < 300) {
    const steps = parts.map((s) => parse(s));
    if (
      steps.every(
        (s) =>
          s && ["open", "browse", "math", "status", "time"].includes(s.tool),
      )
    )
      return { tool: "sequence", steps };
  }
  return null;
}
function recall(notes, query) {
  const words = (query || "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  return notes
    .map((n) => ({
      ...n,
      score: words.reduce(
        (a, w) => a + Number(n.text.toLowerCase().includes(w)),
        0,
      ),
    }))
    .filter((n) => !words.length || n.score)
    .sort((a, b) => b.score - a.score)
    .slice(0, 12);
}
function routine(text) {
  const lines = text
    .trim()
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length || lines.length > 8)
    throw Error("Use one to eight commands.");
  return lines.map((line, i) => {
    const step = parse(line);
    if (
      !step ||
      ![
        "open",
        "window",
        "math",
        "status",
        "time",
        "browse",
        "list",
        "find",
        "test",
      ].includes(step.tool)
    )
      throw Error("Unsupported routine command on line " + (i + 1) + ".");
    return step;
  });
}
module.exports = { parse, recall, routine };
