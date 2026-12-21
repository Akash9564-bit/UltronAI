const project = require("./project");
const { recall } = require("./local");
const { external, readPage } = require("./web");
const { launch, windows } = require("./windows");
const help = [
  "Local commands",
  "• Open notepad and open calculator",
  "• Calculator kholo · twenty plus five",
  "• System status · What time is it?",
  "• Remember I prefer Python · Recall Python",
  "• Search YouTube for ambient music",
  "• Read https://example.com/",
  "• Minimize Notepad · Open VS Code",
  "• Save a routine in Desktop, then say “run routine work”",
  "• Create web project orbit · Create node project api",
  "• List files · Read file index.js · Run tests",
  "• Find files app · Write file notes.md with Hello",
  "• Review file index.js · Explain this project",
  "",
  "Choose a folder in Workspace to start a project. Use Desktop to act on a specific window or control. Attach a screen for visual guidance with a vision model.",
].join("\n");
async function action(step, ctx) {
  const {
    app,
    shell,
    store,
    review,
    signal,
    remote,
    log,
    root,
    setRoot,
    metrics,
  } = ctx;
  signal.throwIfAborted();
  const permit = async (title, detail) => {
    await review(title, detail);
    signal.throwIfAborted();
  };
  const share = async (text) => {
    if (remote) await permit("Share with " + remote, String(text));
    return text;
  };
  const desktop = ctx.desktop || windows;
  if (ctx.targets && step.tool !== "activate") delete ctx.targets.scan;
  switch (step.tool) {
    case "routine": {
      const saved = store
        .rows("routine")
        .map((row) => JSON.parse(row.text))
        .find((item) => item.name.toLowerCase() === step.name.toLowerCase());
      if (!saved) throw Error("Create this routine in Desktop first.");
      const steps = require("./local").routine(saved.text);
      await permit("Run " + saved.name + "?", saved.text);
      const output = [];
      for (const [i, item] of steps.entries()) {
        log("Routine " + (i + 1) + " of " + steps.length + " · " + item.tool);
        output.push(await action(item, ctx));
      }
      return output.join("\n");
    }
    case "help":
      return help;
    case "hello":
      return "Hello. I’m Ultron. I can open apps, inspect a project or remember a preference. Type help for commands.";
    case "sequence": {
      const out = [];
      for (const s of step.steps) out.push(await action(s, ctx));
      return out.join("\n");
    }
    case "math":
      return step.answer;
    case "time":
      return new Date().toLocaleString(undefined, {
        dateStyle: "full",
        timeStyle: "medium",
      });
    case "status": {
      const m = metrics();
      return share(
        [
          m.model,
          "CPU   " + m.cpu + "%",
          "Memory   " + m.ram + "% of " + m.total + " GB",
          "GPU 3D   " + (m.gpu == null ? "Unavailable" : m.gpu + "%"),
          "Uptime   " +
            Math.floor(m.uptime / 3600) +
            "h " +
            Math.floor((m.uptime / 60) % 60) +
            "m",
        ].join("\n"),
      );
    }
    case "remember":
      store.add("note", step.text);
      return "Saved to Memory.";
    case "recall":
      return (
        recall(store.rows("note"), step.query)
          .map((n) => "• " + n.text)
          .join("\n") || "No matching memories."
      );
    case "list": {
      const files = project.list(root);
      return share(files.length ? files.join("\n") : "Empty project folder.");
    }
    case "find":
      return (
        project
          .list(root)
          .filter((f) => f.toLowerCase().includes(step.query.toLowerCase()))
          .join("\n") || "No matching files."
      );
    case "read": {
      const content = project.read(root, step.file);
      const offset = step.offset ?? 0;
      if (!Number.isInteger(offset) || offset < 0 || offset > content.length)
        throw Error("The requested file offset is invalid.");
      const more =
        content.length > offset + 16000
          ? " (more at offset " + (offset + 16000) + ")"
          : "";
      return share(
        step.file + more + "\n" + content.slice(offset, offset + 16000),
      );
    }
    case "edit": {
      const before = project.read(root, step.file);
      const { from, to } = step;
      if (
        typeof from !== "string" ||
        !from ||
        typeof to !== "string" ||
        from === to
      )
        throw Error("Specify an exact original passage and its replacement.");
      const start = before.indexOf(from);
      if (start < 0 || before.indexOf(from, start + 1) !== -1)
        throw Error(
          "The target text must match exactly once. Recheck the file.",
        );
      const next =
        before.slice(0, start) + to + before.slice(start + from.length);
      await permit(
        "Edit " + step.file,
        root +
          "\nLine " +
          before.slice(0, start).split("\n").length +
          "\n\nREMOVE\n" +
          from +
          "\n\nINSERT\n" +
          to,
      );
      project.write(root, step.file, next, before);
      return "Edited " + step.file;
    }
    case "write": {
      const before = project.snapshot(root, step.file);
      if (remote && before?.length > 16000)
        throw Error("Use a targeted edit to change large files.");
      await permit(
        (before === null ? "Create " : "Replace ") + step.file,
        root +
          "\n\n" +
          (before === null ? "" : "CURRENT FILE\n" + before + "\n\n") +
          "NEW CONTENT\n" +
          step.text,
      );
      project.write(root, step.file, step.text, before);
      return "Saved " + step.file;
    }
    case "starter": {
      const files = project.starter(step.kind, step.name);
      project.rootDir(root);
      await permit(
        "Create " + step.name,
        root + "\n\n" + Object.keys(files).join("\n"),
      );
      const target = project.create(root, step.kind, step.name);
      setRoot(target);
      return (
        "Created " +
        target +
        "\n" +
        Object.keys(files).join("\n") +
        "\n\nThe new project is open in Workspace."
      );
    }
    case "test": {
      const kind =
        step.kind ||
        (project.list(root).some((f) => f.endsWith(".py")) ? "python" : "node");
      project.rootDir(root);
      if (!["python", "node"].includes(kind))
        throw Error("Unsupported test runner.");
      await permit(
        "Run project code?",
        root +
          "\n\n" +
          (kind === "python"
            ? "python -m unittest discover -v"
            : "node --test") +
          "\n\nTests run with your Windows account permissions. Only run code you trust. The runner stops after 60 seconds.",
      );
      log("Running " + kind + " tests");
      const result = await project.testProject(root, kind, signal);
      signal.throwIfAborted();
      return share(result);
    }
    case "browse":
    case "page": {
      const url = external(step.url);
      await permit(
        step.tool === "browse"
          ? "Open in your browser?"
          : "Fetch public page text?",
        url +
          (step.tool === "page" && remote
            ? "\n\nPage text will be sent to " + remote
            : ""),
      );
      if (step.tool === "page") return readPage(url, signal);
      await shell.openExternal(url);
      return "Opened " + url;
    }
    case "open": {
      await permit("Launch application?", String(step.name));
      return launch(step.name, app, shell);
    }
    case "activate": {
      const scan = ctx.targets?.scan;
      if (ctx.targets) delete ctx.targets.scan;
      if (
        !scan ||
        Date.now() - scan.at > 90000 ||
        !Number.isSafeInteger(step.number) ||
        step.number < 1 ||
        step.number > scan.items.length
      )
        throw Error("Select a valid control from a fresh inspection.");
      const target = scan.items[step.number - 1];
      if (
        target.role === "Edit" &&
        (typeof step.text !== "string" ||
          step.text.length > 2000 ||
          /[\r\n]/.test(step.text))
      )
        throw Error("Supply a single line of text.");
      return control(
        {
          mode: "invoke",
          window: scan.window,
          control: target,
          text: target.role === "Edit" ? step.text : "",
        },
        ctx,
      );
    }
    case "inspect":
    case "window": {
      if (
        (step.tool === "window" &&
          !["minimize", "maximize", "restore"].includes(step.op)) ||
        typeof step.title !== "string" ||
        !step.title.trim()
      )
        throw Error("Choose a specific window.");
      const wins = await desktop({ mode: "windows" }, { signal });
      const matches = wins.filter((w) =>
        w.title.toLowerCase().includes(String(step.title).toLowerCase()),
      );
      if (matches.length !== 1)
        throw Error("No unique match. Select the window in Desktop.");
      if (step.tool === "inspect") {
        const window = matches[0];
        await permit(
          "Inspect this window?",
          window.app +
            " · " +
            window.title +
            "\n\nRead the names of supported controls. You can review the list before sharing it.",
        );
        const items = await desktop({ mode: "controls", window }, { signal });
        const result = await share(
          items
            .map(
              (c, i) => i + 1 + " · " + c.role + " · " + JSON.stringify(c.name),
            )
            .join("\n") || "No supported controls.",
        );
        ctx.targets.scan = { items, window, at: Date.now() };
        return result;
      }
      return control({ mode: step.op, window: matches[0] }, ctx);
    }
    case "target":
      return "Choose a window in Desktop to activate a named button or replace a text field. Global clicks and keystrokes are disabled.";
    default:
      throw Error("Unknown action.");
  }
}
async function control(data, { review, signal, desktop = windows }) {
  if (!["minimize", "maximize", "restore", "invoke"].includes(data.mode))
    throw Error("Invalid window operation.");
  const control = data.control;
  await review(
    data.mode === "invoke"
      ? control.role === "Edit"
        ? "Replace field text?"
        : "Activate control?"
      : data.mode + " window?",
    data.window.app +
      " · " +
      data.window.title +
      (data.mode === "invoke"
        ? "\n\n" +
          control.role +
          " · " +
          control.name +
          (control.role === "Edit" ? "\n\n" + data.text : "")
        : ""),
  );
  signal.throwIfAborted();
  return desktop(data, { signal });
}
module.exports = { action, control };
