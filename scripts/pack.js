const fs = require("node:fs"),
  path = require("node:path");
const base = path.resolve(__dirname, "..");
const output = path.join(base, "dist", "Ultron AI");
const target = path.join(output, "resources", "app");
if (process.platform !== "win32" || process.arch !== "x64")
  throw Error("Use Windows x64 to build this edition.");
process.chdir(base);
fs.mkdirSync(output, { recursive: true });
fs.cpSync("node_modules/electron/dist", output, {
  recursive: true,
  filter: (f) => !f.endsWith("default_app.asar") && !f.endsWith("electron.exe"),
});
fs.copyFileSync(
  "node_modules/electron/dist/electron.exe",
  path.join(output, "Ultron AI.exe"),
);
const copy = (f) => {
  const dest = path.join(target, f);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.cpSync(f, dest, { recursive: true });
};
for (const f of [
  "package.json",
  "src",
  "ui",
  "vendor",
  "scripts/smoke.js",
  "node_modules/lucide/dist/umd/lucide.min.js",
  "node_modules/three/build/three.module.js",
  "node_modules/three/build/three.core.js",
  "node_modules/three/LICENSE",
  "node_modules/lucide/LICENSE",
])
  copy(f);
if (require("../src/offline").available()) {
  const model = "offline/model/qwen.gguf";
  const sum = require("node:crypto").createHash("sha256");
  const buf = Buffer.alloc(1024 * 1024),
    fd = fs.openSync(model, "r");
  let n;
  while ((n = fs.readSync(fd, buf)) > 0) sum.update(buf.subarray(0, n));
  fs.closeSync(fd);
  if (
    sum.digest("hex") !==
    "9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031"
  )
    throw Error("Local model integrity check failed.");
  copy(model);
  copy("offline/model/LICENSE");
  for (const f of fs.readdirSync("offline/runtime"))
    if (
      /^(?:ggml.*\.dll|libomp.dll|llama(?:-common|-completion-impl)?.dll|llama-completion.exe|LICENSE.*|mtmd.dll)$/i.test(
        f,
      )
    )
      copy("offline/runtime/" + f);
}
fs.copyFileSync("README.md", path.join(output, "README.md"));
console.log(path.join(output, "Ultron AI.exe"));
