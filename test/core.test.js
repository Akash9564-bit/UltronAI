const test = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { parse, recall } = require("../src/local");
test("screen text matching uses unique, contiguous words", () => {
  const { match } = require("../src/vision");
  const sample = {
    words: [
      { word: "Save", x: 250, y: 210 },
      { word: "changes!", x: 350, y: 210 },
    ],
  };
  assert.deepEqual(match([sample], "save changes"), [[300, 210]]);
  assert.equal(match([sample, sample], "Save").length, 2);
  assert.equal(match([sample], "Sav").length, 0);
});
test("routines are bounded and validated before execution", () => {
  const { routine } = require("../src/local");
  assert.equal(routine("open VS Code\nopen browser\nsystem status").length, 3);
  for (const cmd of [
    "run routine work",
    "open browser\nwrite file app.js with x",
    "open notepad\n".repeat(9),
  ])
    assert.throws(() => routine(cmd));
});
const { openStore } = require("../src/store");
const { agent, config, complete } = require("../src/brain");
const { action } = require("../src/actions");
const { publicIP, external } = require("../src/web");
const project = require("../src/project");
const tmp = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ultron-unit-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return fs.realpathSync.native(dir);
};
const context = (root, review = async () => {}) => ({
  signal: new AbortController().signal,
  root,
  review,
  log: () => {},
});
test("English, Hindi, Hinglish and chained commands", () => {
  assert.equal(parse("Hey Ultron, open calculator").name, "calculator");
  assert.equal(parse("कैलकुलेटर खोलो").name, "calculator");
  assert.equal(parse("notepad kholo").name, "notepad");
  assert.equal(parse("open notepad and open calculator").steps.length, 2);
  assert.match(parse("twenty plus seven").answer, /27/);
  assert.match(parse("YouTube par lofi search karo").url, /youtube.*lofi/);
  assert.equal(parse("do not open calculator"), null);
});
test("model and browser destinations", () => {
  assert.throws(() =>
    config({ provider: "custom", root: "http://example.com", model: "x" }),
  );
  assert.throws(() =>
    config({
      provider: "custom",
      root: "https://name:key@example.com",
      model: "x",
    }),
  );
  assert.throws(() => external("file:///C:/"));
  assert.equal(publicIP("127.0.0.1"), false);
  assert.equal(publicIP("192.168.1.1"), false);
  assert.equal(publicIP("8.8.8.8"), true);
});
test("memory persists and can be forgotten", (t) => {
  const file = path.join(tmp(t), "test.db");
  let db = openStore(file);
  db.add("note", "likes Python");
  db.add("note", "likes stars");
  db.close();
  db = openStore(file);
  const rows = recall(db.rows("note"), "Python");
  assert.equal(rows.length, 1);
  db.remove("note", rows[0].id);
  assert.equal(db.rows("note").length, 1);
  db.close();
});
test("project scope and concurrent edit protection", (t) => {
  const root = tmp(t);
  for (const f of [
    "../a",
    "C:/a",
    "\\\\server\\foo",
    "dir/.env",
    "secrets.txt",
    "x:alternate",
    "a.exe",
    "aux.py",
    "x.",
  ])
    assert.throws(() => project.resolve(root, f));
  project.write(root, "dir/name.js", "original", null);
  assert.throws(() =>
    project.write(root, "dir/name.js", "new content", "wrong"),
  );
  assert.equal(project.read(root, "dir/name.js"), "original");
  fs.linkSync(path.join(root, "dir/name.js"), path.join(root, "link"));
  assert.throws(() => project.read(root, "link"));
});
for (const kind of ["node", "python", "web"])
  test(kind + " starter", async (t) => {
    const root = project.create(tmp(t), kind, "Example");
    assert.ok(project.list(root).length >= 2);
    if (kind !== "web")
      assert.match(await project.testProject(root, kind), /^Passed/);
  });
test("declined or cancelled action cannot write", async (t) => {
  const root = tmp(t);
  const req = { tool: "write", file: "app.js", text: "x" };
  await assert.rejects(
    action(
      req,
      context(root, async () => {
        throw Error("declined");
      }),
    ),
    /declined/,
  );
  const ac = new AbortController();
  await assert.rejects(
    action(req, {
      ...context(root, async () => ac.abort()),
      signal: ac.signal,
    }),
  );
  assert.deepEqual(project.list(root), []);
});
test("page through large files and edit an exact match without rewriting other contents", async (t) => {
  const root = tmp(t);
  const ctx = { ...context(root), remote: "test" };
  const lines = "Example\r\n".repeat(2300);
  project.write(root, "a.js", lines + "unique", null);
  const req = {
    tool: "edit",
    file: "a.js",
    from: "Example",
    to: "replacement",
  };
  await assert.rejects(action(req, ctx), /exactly once/);
  await assert.rejects(
    action({ tool: "write", file: "a.js", text: "oops" }, ctx),
    /targeted edit/,
  );
  assert.match(
    await action({ tool: "read", file: "a.js", offset: 16000 }, ctx),
    /unique/,
  );
  await action({ ...req, from: "unique", to: "$&" }, ctx);
  assert.equal(project.read(root, "a.js"), lines + "$&");
});
test("project agent works against a loopback provider and verifies edits", async (t) => {
  const root = project.create(tmp(t), "node", "test");
  const queue = [
    { tool: "list" },
    { tool: "read", file: "index.js" },
    { tool: "write", file: "info.md", text: "demo" },
    { tool: "test", kind: "node" },
    "Verified.",
  ];
  let i = 0;
  const server = require("node:http").createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    assert.equal(req.url, "/v1/chat/completions");
    if (i === 4)
      assert.match(JSON.parse(body).messages.at(-1).content, /Passed/);
    const step = queue[i++];
    res.end(
      JSON.stringify({
        choices: [
          {
            message: {
              content: typeof step === "string" ? step : JSON.stringify(step),
            },
          },
        ],
      }),
    );
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  t.after(() => server.close());
  const cfg = {
    provider: "custom",
    root: "http://127.0.0.1:" + server.address().port + "/v1",
    model: "test",
  };
  const approvals = [];
  const ctx = {
    ...context(root, async (title) => approvals.push(title)),
    remote: "localhost",
  };
  const result = await agent({
    ...ctx,
    prompt: "Check this project",
    invoke: (...args) => complete(cfg, "", ...args),
    run: (step) => action(step, ctx),
  });
  assert.equal(result.text, "Verified.");
  assert.equal(project.read(root, "info.md"), "demo");
  assert.equal(approvals.length, 5);
});
test("unknown tools and duplicate actions stop the agent", async () => {
  for (const tool of ["shell", "open"])
    await assert.rejects(
      agent({
        ...context(""),
        prompt: "test",
        invoke: async () => JSON.stringify({ tool }),
        run: async () => "",
      }),
      /unavailable|Repeated/,
    );
});
test("a shared window inspection permits one reviewed control invocation", async () => {
  const approvals = [],
    calls = [];
  const ctx = {
    ...context("", async (title) => approvals.push(title)),
    remote: "test-model",
    targets: {},
    desktop: async (request) => {
      calls.push(request.mode);
      if (request.mode === "windows")
        return [{ app: "demo", title: "Demo app" }];
      if (request.mode === "controls")
        return [{ id: "15", name: "Save", role: "Button" }];
      assert.equal(request.control.id, "15");
      return "ok";
    },
  };
  const invoke = { tool: "activate", number: 1 };
  await assert.rejects(action(invoke, ctx), /fresh inspection/);
  assert.match(await action({ tool: "inspect", title: "demo" }, ctx), /Save/);
  assert.equal(await action(invoke, ctx), "ok");
  await assert.rejects(action(invoke, ctx), /fresh inspection/);
  assert.deepEqual(calls, ["windows", "controls", "invoke"]);
  assert.equal(approvals.length, 3);
});
test("a rejected window scan never sends controls to a model", async () => {
  const ctx = {
    ...context("", async () => {
      throw Error("Declined");
    }),
    targets: {},
    desktop: async (request) => {
      assert.equal(request.mode, "windows");
      return [{ app: "test", title: "Draft" }];
    },
  };
  await assert.rejects(
    action({ tool: "inspect", title: "Draft" }, ctx),
    /Declined/,
  );
  assert.equal(ctx.targets.scan, undefined);
});
test("screen guide uses bounded preview coordinates", async () => {
  const { guidePosition } = await import("../vendor/freefall/mapping.js");
  assert.ok(guidePosition(1000, 1600, 0, 100) < 100);
  assert.ok(guidePosition(-1, 1600, 0, 100) > 0);
  const reply = await agent({
    ...context(""),
    prompt: "point",
    image: "sample",
    invoke: async () => '{"tool":"guide","x":25,"y":50,"text":"here"}',
  });
  assert.deepEqual(reply.point, [25, 50]);
});
