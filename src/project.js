"use strict";
const fs = require("node:fs"),
  path = require("node:path");
const { spawn } = require("node:child_process");
const exclude =
  /^(?:\.|node_modules$|dist$|build$|target$|coverage$|__pycache__$|venv$|con$|prn$|aux$|nul$|(?:com|lpt)\d(?:\.|$))|(?:secret|password|credential|token|private[_-]?key)|\.(?:pem|key|pfx|p12|kdbx|env|db|sqlite|exe|dll|lnk|url|bat|cmd|ps1|vbs|hta|scr)$/i;
function allowed(name) {
  return (
    !!name &&
    name.length <= 180 &&
    !exclude.test(name) &&
    !/[\\/:*?"<>|\x00-\x1f]|[. ]$/.test(name) &&
    !/^(?:con|prn|aux|nul)\./i.test(name)
  );
}
function rootDir(root) {
  if (!root) throw Error("Choose a project folder in Workspace first.");
  const real = fs.realpathSync.native(root);
  if (
    !fs.statSync(real).isDirectory() ||
    real === path.parse(real).root ||
    real.toLowerCase() !== root.toLowerCase()
  )
    throw Error("Choose a regular project folder, not a drive or link.");
  return real;
}
function resolve(root, relative) {
  const parts = String(relative).replaceAll("\\", "/").split("/");
  if (!parts.every(allowed) || parts.length > 18)
    throw Error(
      "Use a relative project path. Private files, links and system paths are excluded.",
    );
  let current = rootDir(root);
  for (const [i, name] of parts.entries()) {
    current = path.join(current, name);
    const st = fs.lstatSync(current, { throwIfNoEntry: false });
    if (
      st &&
      (st.isSymbolicLink() ||
        (st.nlink > 1 && st.isFile()) ||
        fs.realpathSync.native(current).toLowerCase() !==
          current.toLowerCase() ||
        !(i === parts.length - 1 ? st.isFile() : st.isDirectory()))
    )
      throw Error("Unsafe link or invalid project path.");
  }
  return current;
}
function list(root) {
  const files = [];
  function scan(dir, rel = "", depth = 0) {
    if (depth > 12) return;
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      if (files.length >= 1200) return;
      if (!allowed(item.name) || item.isSymbolicLink()) continue;
      const key = rel + item.name;
      if (item.isFile()) files.push(key);
      else if (item.isDirectory()) {
        try {
          scan(path.join(dir, item.name), key + "/", depth + 1);
        } catch {}
      }
    }
  }
  scan(rootDir(root));
  return files.sort();
}
function read(root, file) {
  const p = resolve(root, file);
  if (fs.statSync(p).size > 256 * 1024)
    throw Error("File exceeds the 256 KB editor limit.");
  const buffer = fs.readFileSync(p);
  if (buffer.includes(0) || !require("node:buffer").isUtf8(buffer))
    throw Error("The editor supports UTF-8 text files only.");
  return buffer.toString();
}
function snapshot(root, file) {
  return fs.existsSync(resolve(root, file)) ? read(root, file) : null;
}
function write(root, file, text, before) {
  if (
    typeof text !== "string" ||
    Buffer.byteLength(text) > 256 * 1024 ||
    text.includes("\x00")
  )
    throw Error("Expected up to 256 KB of text.");
  if (snapshot(root, file) !== before)
    throw Error("The file changed. Reopen it before saving.");
  const p = resolve(root, file);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  resolve(root, file);
  if (before === null) fs.writeFileSync(p, text, { flag: "wx" });
  else {
    const temp = p + "." + require("node:crypto").randomUUID() + ".tmp";
    fs.writeFileSync(temp, text, { flag: "wx" });
    try {
      fs.renameSync(temp, p);
    } finally {
      if (fs.existsSync(temp)) fs.unlinkSync(temp);
    }
  }
}
function starter(kind, name) {
  if (!/^[a-z0-9][a-z0-9_-]{0,59}$/i.test(name) || !allowed(name))
    throw Error(
      "Use a project name with letters, digits, underscores or hyphens.",
    );
  const templates = {
    node: {
      "package.json": JSON.stringify(
        {
          name: name.toLowerCase(),
          private: true,
          scripts: { start: "node index.js", test: "node --test" },
        },
        null,
        2,
      ),
      "index.js":
        "function greet(name) { return 'Hello, ' + name + '!' }\nif (require.main === module) console.log(greet('world'))\nmodule.exports = greet\n",
      "index.test.js":
        "const test = require('node:test')\nconst assert = require('node:assert/strict')\nconst greet = require('./index')\ntest('greets by name', () => assert.equal(greet('Ada'), 'Hello, Ada!'))\n",
    },
    python: {
      "main.py":
        'def greet(name):\n    return f"Hello, {name}!"\n\nif __name__ == "__main__":\n    print(greet("world"))\n',
      "test_main.py":
        'import unittest\nfrom main import greet\n\nclass TestGreeting(unittest.TestCase):\n    def test_name(self):\n        self.assertEqual(greet("Ada"), "Hello, Ada!")\n',
    },
    web: {
      "index.html":
        '<!doctype html><html lang="en"><meta charset="UTF-8"><meta name="viewport" content="width=device-width"><title>' +
        name +
        '</title><link rel="stylesheet" href="style.css"><main><h1>' +
        name +
        '</h1><button>Clicks · 0</button></main><script src="app.js"></script></html>',
      "style.css":
        "body{margin:0;display:grid;place-items:center;min-height:100vh;background:#0a1221;color:#eef;font:24px system-ui;text-align:center}button{background:#65efff;color:#03121a;padding:14px 24px;border:none;border-radius:30px;font:inherit;cursor:pointer}",
      "app.js":
        "let count = 0\nconst button = document.querySelector('button')\nbutton.onclick = () => { button.textContent = 'Clicks · ' + ++count }\n",
    },
  };
  if (!Object.hasOwn(templates, kind)) throw Error("Unsupported project type.");
  return templates[kind];
}
function create(root, kind, name) {
  const files = starter(kind, name);
  const folder = resolve(root, name);
  fs.mkdirSync(folder);
  for (const [file, content] of Object.entries(files))
    write(folder, file, content, null);
  return folder;
}
function environment() {
  const env = {};
  for (const key of [
    "SystemRoot",
    "WINDIR",
    "PATH",
    "PATHEXT",
    "TEMP",
    "TMP",
    "USERPROFILE",
    "LOCALAPPDATA",
    "APPDATA",
    "ProgramFiles",
    "ProgramFiles(x86)",
    "COMSPEC",
  ])
    if (process.env[key]) env[key] = process.env[key];
  return env;
}
function testProject(root, kind, signal) {
  const cwd = rootDir(root);
  const env = environment();
  let bin = process.execPath,
    args = ["--test"];
  if (kind === "python") {
    bin = process.env.PATH.split(path.delimiter)
      .filter((p) => path.isAbsolute(p))
      .map((p) => path.join(p, "python.exe"))
      .find((p) => fs.existsSync(p));
    if (!bin) throw Error("Python was not found on PATH.");
    args = ["-m", "unittest", "discover", "-v"];
  } else if (kind === "node") {
    if (process.versions.electron) env.ELECTRON_RUN_AS_NODE = "1";
  } else throw Error("Choose node or python.");
  signal?.throwIfAborted();
  return new Promise((ok, fail) => {
    const child = spawn(bin, args, {
      cwd,
      env,
      windowsHide: true,
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "",
      stopped = false;
    function stop() {
      stopped = true;
      if (!child.pid || child.exitCode !== null) return;
      if (process.platform === "win32")
        spawn(
          path.join(process.env.SystemRoot, "System32", "taskkill.exe"),
          ["/PID", String(child.pid), "/T", "/F"],
          { windowsHide: true },
        ).on("error", () => child.kill());
      else child.kill();
    }
    const timer = setTimeout(stop, 60000);
    signal?.addEventListener("abort", stop, { once: true });
    for (const stream of [child.stdout, child.stderr])
      stream.on("data", (b) => (out = (out + b).slice(-24000)));
    child.once("error", fail);
    child.once("close", (code) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", stop);
      ok(
        (stopped ? "Stopped" : code === 0 ? "Passed" : "Failed") +
          " · exit " +
          code +
          "\n" +
          out,
      );
    });
  });
}
module.exports = {
  list,
  read,
  resolve,
  write,
  snapshot,
  create,
  starter,
  testProject,
  environment,
  rootDir,
};
