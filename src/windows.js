const fs = require("node:fs"),
  path = require("node:path");
const { spawn } = require("node:child_process");
const { environment } = require("./project");
const { programs, folders } = require("../vendor/opensky/commands");
const {
  windowsApps,
  openWindowsApp,
} = require("../vendor/opensky/windows-apps");
const script = Buffer.from(
  fs.readFileSync(path.join(__dirname, "windows.ps1"), "utf8"),
  "utf16le",
).toString("base64");
function windows(request, { signal, onPhase } = {}) {
  signal?.throwIfAborted();
  return new Promise((ok, fail) => {
    const file = path.join(
      process.env.SystemRoot,
      "System32",
      "WindowsPowerShell",
      "v1.0",
      "powershell.exe",
    );
    const child = spawn(
      file,
      ["-NoProfile", "-NonInteractive", "-EncodedCommand", script],
      {
        env: environment(),
        windowsHide: true,
        signal,
        timeout:
          { wake: 0, listen: 30000, speak: 120000 }[request.mode] ?? 12000,
      },
    );
    let buf = "",
      answer;
    child.on("error", fail);
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (data) => {
      buf += data;
      let pos;
      while ((pos = buf.indexOf("\n")) !== -1) {
        const line = buf.slice(0, pos).trim();
        buf = buf.slice(pos + 1);
        try {
          const obj = JSON.parse(line);
          if (obj?.phase) onPhase?.(obj.phase);
          else answer = obj;
        } catch {}
      }
    });
    child.stderr.resume();
    child.stdin.on("error", () => {});
    child.stdin.end(JSON.stringify({ ...request, owner: process.pid }) + "\n");
    child.on("close", (code) => {
      if (code !== 0 || answer?.error)
        fail(
          Error(
            answer?.error ||
              "Windows did not complete the request. Check permissions and try again.",
          ),
        );
      else ok(answer);
    });
  });
}
async function launch(name, app, shell) {
  if (folders.includes(name)) {
    const err = await shell.openPath(app.getPath(name));
    if (err) throw Error(err);
  } else if (
    windowsApps.includes(name) &&
    !["whatsapp", "teams"].includes(name)
  ) {
    await openWindowsApp(name, {
      run: (f, a, o) => spawn(f, a, { ...o, env: environment() }),
    });
  } else {
    const aliases = { teams: "msteams:", whatsapp: "whatsapp:" };
    const target = Object.hasOwn(aliases, name)
      ? aliases[name]
      : Object.hasOwn(programs, name)
        ? programs[name][1]
        : null;
    if (!target)
      throw Error(
        "Unsupported application. Try Notepad, Calculator, Edge or VS Code.",
      );
    if (!target.endsWith(".exe")) await shell.openExternal(target);
    else {
      const candidates =
        target === "chrome.exe"
          ? [
              process.env.ProgramFiles,
              process.env["ProgramFiles(x86)"],
              process.env.LOCALAPPDATA,
            ]
              .filter(Boolean)
              .map((r) => path.join(r, "Google/Chrome/Application/chrome.exe"))
          : [
              path.join(
                process.env.SystemRoot,
                target === "explorer.exe" ? "" : "System32",
                target,
              ),
            ];
      const bin = candidates.find((p) => fs.existsSync(p));
      if (!bin)
        throw Error("Application not found in a standard install folder.");
      const child = spawn(bin, [], {
        env: environment(),
        stdio: "ignore",
        detached: true,
      });
      await require("node:events").once(child, "spawn");
      child.unref();
    }
  }
  return "Launch requested for " + name + ".";
}
module.exports = { windows, launch };
