import { boot } from "./robot.js";
import { guidePosition } from "../vendor/freefall/mapping.js";
const $ = (s) => document.querySelector(s),
  all = (s) => Array.from(document.querySelectorAll(s));
const call = window.ultron.invoke;
const icon = (name) => '<i data-lucide="' + name + '"></i>';
const icons = () => window.lucide.createIcons();
const esc = (t) =>
  String(t ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const html = (sel, value) => {
  $(sel).innerHTML = value;
  icons();
};
const click = (id, fn) => ($("#" + id).onclick = fn);
let s = await call("state"),
  page = "Console",
  chatOpen = false,
  busy = false,
  listening = false,
  armed = false,
  speaking = false,
  attached = "",
  tone,
  toastID,
  latest,
  robot = () => {},
  reviewId,
  mini = false;
const modal = $("#modal"),
  input = $("#input"),
  messages = $("#messages");
function leaveEditor() {
  const editor = $("#editor");
  if (page !== "Workspace" || !editor || editor.dataset.dirty !== "yes")
    return true;
  if (!confirm("Discard unsaved changes to this file?")) return false;
  editor.dataset.dirty = "no";
  return true;
}
window.onbeforeunload = (e) => {
  if (!leaveEditor()) e.returnValue = false;
};
function toast(text) {
  if (modal.open) {
    $("#messageError").textContent = text;
    return;
  }
  clearTimeout(toastID);
  $("#toast").textContent = text;
  $("#toast").hidden = false;
  toastID = setTimeout(() => ($("#toast").hidden = true), 4400);
}
function error(err) {
  toast(
    (err.message || String(err))
      .replace(/^Error invoking remote method 'ultron': (Error: )?/, "")
      .replace(/^Error: /, ""),
  );
}
window.addEventListener("unhandledrejection", (e) => {
  error(e.reason);
  e.preventDefault();
});
function popup(title, body, yes, fn) {
  modal.className = "";
  html(
    "#modalContent",
    "<h2>" +
      esc(title) +
      "</h2>" +
      body +
      '<div id="messageError"></div><div class="buttons"><button id="cancel">' +
      (yes ? "Cancel" : "Close") +
      "</button>" +
      (yes ? '<button id="confirm" class="primary">' + yes + "</button>" : "") +
      "</div>",
  );
  click("cancel", () => modal.close());
  if (yes)
    click("confirm", async () => {
      const button = $("#confirm");
      button.disabled = true;
      try {
        if ((await fn()) !== false) modal.close();
      } finally {
        button.disabled = false;
      }
    });
  if (!modal.open) modal.showModal();
}
const button = (id, name, ico, cls = "") =>
  '<button class="' +
  cls +
  '" id="' +
  id +
  '">' +
  (ico ? icon(ico) : "") +
  name +
  "</button>";
const pages = {
  Console: "layout-dashboard",
  Workspace: "folder-code",
  Desktop: "monitor",
  Memory: "brain",
  Activity: "activity",
};
html(
  "#nav",
  Object.entries(pages)
    .map(([n, i]) => button(n, n, i))
    .join(""),
);
for (const n in pages) click(n, () => navigate(n));
function navigate(name) {
  if (!leaveEditor()) return false;
  page = name;
  $("#console").hidden = name !== "Console";
  $("#page").hidden = name === "Console";
  for (const n in pages) $("#" + n).classList.toggle("active", n === name);
  if (name === "Workspace") workspace();
  if (name === "Desktop") desktop();
  if (name === "Memory") memory();
  if (name === "Activity") activity();
  if (name === "Console") {
    showChat(false);
    input.focus();
  }
  return true;
}
function showChat(on = true) {
  chatOpen = on;
  document.body.classList.toggle("conversation", on);
  $("#chat").hidden = !on;
  if (on) messages.scrollTop = messages.scrollHeight;
}
function resetChat() {
  messages.replaceChildren();
  showChat(false);
  call("new");
  input.focus();
}
function history() {
  messages.replaceChildren();
  for (const m of s.history) message(m.role, m.text);
  showChat();
  if (!messages.children.length) message("assistant", "No saved messages yet.");
}
function update() {
  const c = s.settings;
  document.body.classList.toggle("violet", c.theme === "violet");
  tone = getComputedStyle(document.body).getPropertyValue("--accent").trim();
  $("#model span").textContent =
    c.model || (s.offline ? "Qwen3 · On device" : "Local commands");
  html(
    "#speaker",
    icon(c.voice ? "volume-2" : "volume-x") +
      "Voice " +
      (c.voice ? "on" : "off"),
  );
  $("#connection").textContent = c.root
    ? c.provider.toUpperCase() + " selected"
    : "Local mode";
  html(
    "#projectName",
    icon("folder") +
      esc(s.root ? s.root.split(/[\\/]/).pop() : "No project open"),
  );
  $("#hotkey").textContent = s.shortkey
    ? "Ctrl + Shift + Space  ·  Voice"
    : "Enter  ·  Send";
}
const quick = [
  ["Screen vision", "scan-eye", capture],
  ["Open project", "folder-open", choose],
  ["Web search", "globe", search],
  ["Commands", "terminal", () => submit("help")],
];
html(
  "#actions",
  quick
    .map(([label, i], n) => button("q" + n, label + icon("chevron-right"), i))
    .join(""),
);
quick.forEach((q, n) => click("q" + n, q[2]));
const gauges = [
  ["cpu", "CPU", "#5aeaff"],
  ["ram", "Memory", "#a18bff"],
  ["gpu", "GPU · 3D", "#5cdcb2"],
];
const data = { cpu: [], gpu: [], ram: [] };
html(
  "#gauges",
  gauges
    .map(
      ([k, label, color]) =>
        '<div class="gauge" style="--tone:' +
        color +
        '">' +
        label +
        '<b id="' +
        k +
        '"></b><canvas width="480" height="84"></canvas></div>',
    )
    .join(""),
);
function stats(m) {
  gauges.forEach(([k, label, color]) => {
    const a = data[k],
      v = m[k];
    const el = $("#" + k);
    el.textContent = v == null ? "—" : v + "%";
    if (v == null) return;
    a.push(v);
    if (a.length > 48) a.shift();
    const ctx = el.nextElementSibling.getContext("2d");
    ctx.clearRect(0, 0, 480, 84);
    const gradient = ctx.createLinearGradient(0, 0, 0, 84);
    gradient.addColorStop(0, color + "50");
    gradient.addColorStop(1, color + "04");
    ctx.beginPath();
    ctx.moveTo(0, 79 - a[0] * 0.73);
    a.forEach((v, i) =>
      ctx.lineTo(((48 - a.length + i) * 480) / 47, 79 - v * 0.73),
    );
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.lineTo(480, 84);
    ctx.lineTo(0, 84);
    ctx.fillStyle = gradient;
    ctx.fill();
  });
}
const clock = () =>
  ($("#clock span").textContent = new Date().toLocaleTimeString());
clock();
setInterval(clock, 1000);
const wave = $("#wave").getContext("2d");
setInterval(() => {
  if (document.hidden || page !== "Console") return;
  wave.clearRect(0, 0, 160, 64);
  wave.fillStyle = tone;
  for (let i = 0; i < 25; i++) {
    const amp =
      (listening || speaking ? 51 : busy ? 39 : 25) *
      Math.sin((Math.PI * i) / 24);
    const h =
      4 +
      amp *
        Math.abs(
          Math.sin(
            i * 5.29 + performance.now() / (listening || speaking ? 105 : 640),
          ),
        );
    wave.fillRect(6 + i * 6, 32 - h / 2, 3, h);
  }
}, 70);
function status() {
  let mode = busy
    ? "thinking"
    : listening
      ? "listening"
      : speaking
        ? "speaking"
        : "idle";
  robot(mode);
  $("#state b").textContent =
    mode === "idle" ? (armed ? "Wake word on" : "System ready") : mode;
  $("h1").textContent = listening
    ? "Listening…"
    : armed
      ? "Say “Hey Ultron”"
      : "How can I help?";
  $("#mic").classList.toggle("live", listening || armed);
  html(
    "#send",
    icon(busy || speaking || listening || armed ? "square" : "arrow-up"),
  );
  $("#send").title = busy || speaking || listening || armed ? "Stop" : "Send";
  $("#progress").hidden = !busy && !armed && !listening && !speaking;
  $("#progress").textContent = listening
    ? "Listening…"
    : armed
      ? "Waiting for “Hey Ultron”"
      : speaking
        ? "Speaking…"
        : busy
          ? latest || "Working…"
          : "";
}
function mark(image, point) {
  const a = document.createElement("div");
  a.className = "marker";
  const img = new Image();
  img.src = image;
  a.append(img);
  if (point) {
    const pin = document.createElement("i");
    a.append(pin);
    img.onload = () => {
      pin.style.left = guidePosition(point[0], img.naturalWidth, 0, 100) + "%";
      pin.style.top = guidePosition(point[1], img.naturalHeight, 0, 100) + "%";
    };
  }
  a.onclick = () => {
    popup("Screen preview", '<div id="large"></div>');
    modal.className = "wide";
    $("#large").append(a.cloneNode(true));
  };
  return a;
}
function message(role, text, failed = false, image, point) {
  const div = document.createElement("div");
  div.className = "message " + role + (failed ? " failed" : "");
  if (role === "assistant")
    div.innerHTML = "<strong>" + icon("bot") + " Ultron</strong>";
  if (image) div.append(mark(image, point));
  text.split(String.fromCharCode(96).repeat(3)).forEach((t, n) => {
    if (t) {
      const p = document.createElement(n % 2 ? "pre" : "p");
      p.textContent = t;
      div.append(p);
    }
  });
  if (role === "assistant") {
    const actions = document.createElement("div");
    actions.innerHTML =
      '<button title="Copy">' +
      icon("copy") +
      "Copy</button><button>" +
      icon("volume-2") +
      "Speak</button>";
    actions.firstChild.onclick = async () => {
      await call("copy", text);
      toast("Copied");
    };
    actions.lastChild.onclick = () => say(text);
    div.append(actions);
  }
  messages.append(div);
  icons();
  messages.scrollTop = messages.scrollHeight;
}
async function say(text) {
  if (speaking) {
    await call("quiet");
    return;
  }
  if (busy || armed || listening) return;
  speaking = true;
  status();
  try {
    await call("speak", text);
  } finally {
    speaking = false;
    status();
  }
}
async function submit(text) {
  if (busy || !text?.trim()) return;
  if (page !== "Console" && !navigate("Console")) return;
  input.value = "";
  input.style.height = "";
  const img = attached;
  attached = "";
  $("#attachment").hidden = true;
  showChat();
  message("user", text, false, img);
  busy = true;
  latest = "";
  status();
  try {
    const result = await call("chat", { text, image: !!img });
    message(
      "assistant",
      result.text,
      result.failed,
      result.point ? img : null,
      result.point,
    );
    s = await call("state");
    update();
    if (s.settings.voice && !result.failed) {
      busy = false;
      await say(result.text);
    }
  } catch (e) {
    error(e);
  } finally {
    busy = false;
    status();
  }
}
async function mic(wake = false) {
  if (listening || armed || busy || speaking) {
    await call("stop");
    return;
  }
  if (modal.open || $("#approval").open) return;
  if (page !== "Console" && !navigate("Console")) return;
  armed = wake;
  listening = !wake;
  status();
  let text;
  try {
    text = await call("listen", wake);
  } finally {
    armed = false;
    listening = false;
    status();
  }
  if (text) {
    input.value = text;
    input.focus();
    if (wake) submit(text);
  } else toast("Voice input ended.");
}
async function capture() {
  if (busy || armed || listening) return;
  if (mini) await call("mini");
  if (page !== "Console" && !navigate("Console")) return;
  attached = await call("capture");
  showChat();
  $("#attachment img").src = attached;
  $("#attachment").hidden = false;
  $("#attachment span").textContent = s.settings.root
    ? "Screen attached · " + s.settings.provider
    : "On device · Try “find Settings” or “read screen”";
  $("#attachment img").onclick = () => mark(attached).click();
  input.focus();
}
function search() {
  popup(
    "Search the web",
    '<label>Search query<input id="query" placeholder="What are you looking for?"></label><label>Search engine<select id="engine"><option>Google</option><option>YouTube</option></select></label>',
    "Search",
    () => {
      const q = $("#query").value.trim();
      if (!q) return false;
      submit("search " + $("#engine").value + " for " + q);
    },
  );
  $("#query").focus();
}
function settings() {
  const c = s.settings,
    providers = {
      local: s.offline ? "On device · Qwen3 0.6B" : "Local commands",
      ollama: "Ollama",
      openai: "OpenAI",
      gemini: "Google Gemini",
      openrouter: "OpenRouter",
      custom: "Custom · OpenAI compatible",
    };
  const check = (id, text, on) =>
    '<label class="check"><input type="checkbox" id="' +
    id +
    '" ' +
    (on ? "checked" : "") +
    ">" +
    text +
    "</label>";
  popup(
    "Settings",
    '<label>AI provider<select id="provider">' +
      Object.entries(providers)
        .map(
          ([key, value]) =>
            '<option value="' + key + '">' + value + "</option>",
        )
        .join("") +
      '</select></label><div id="remote"><label id="base">Base URL<input id="endpoint"></label><label>Model ID<input id="modelid"></label><label>Vision model · optional<input id="vision" placeholder="Use the same model"></label><label>API key<input id="key" type="password" autocomplete="off"></label>' +
      check("forgetKey", "Remove saved key", false) +
      check(
        "shareNotes",
        "Include relevant memories with AI requests",
        c.shareNotes,
      ) +
      '<p class="sub">Messages and recent replies go to this provider. Review each project read and screen share. Changing endpoints clears the saved key.</p></div><p class="sub" id="localInfo">Local commands work offline. ' +
      (s.offline ? "Qwen handles basic text chat. " : "") +
      'Choose a provider for agent tools and vision.</p><label>Accent<select id="theme"><option value="cyan">Glacier cyan</option><option value="violet">Ion violet</option></select></label>' +
      check("voiceOut", "Read replies aloud", c.voice) +
      check("sound", "Play interface sounds", c.sound) +
      '<div class="row">' +
      button("wake", "Hey Ultron", "mic", "outline") +
      button("verify", "Test saved model", "plug", "outline") +
      '</div><p class="sub">Wake mode listens locally for one request. Wait for the beep before speaking. Stop with Esc.</p>',
    "Save settings",
    async () => {
      s = await call("save", {
        provider: $("#provider").value,
        root: $("#endpoint").value,
        model: $("#modelid").value,
        vision: $("#vision").value,
        key: $("#key").value,
        forget: $("#forgetKey").checked,
        theme: $("#theme").value,
        voice: $("#voiceOut").checked,
        sound: $("#sound").checked,
        shareNotes: $("#shareNotes").checked,
      });
      update();
    },
  );
  $("#theme").value = c.theme;
  const p = $("#provider");
  p.value = c.provider;
  p.onchange = () => {
    const same = p.value === c.provider;
    $("#remote").hidden = p.value === "local";
    $("#localInfo").hidden = !$("#remote").hidden;
    $("#base").hidden = p.value !== "custom";
    $("#modelid").value = same ? c.model : s.providers[p.value][1];
    $("#endpoint").value = same ? c.root : s.providers[p.value][0];
    $("#vision").value = same ? c.vision : "";
    $("#key").value = "";
    $("#key").placeholder =
      same && s.hasKey
        ? "Saved · leave blank to keep"
        : "Optional for local servers";
  };
  p.onchange();
  click("wake", () => {
    modal.close();
    mic(true);
  });
  click("verify", async () => {
    $("#messageError").textContent = "Checking…";
    $("#messageError").textContent = await call("testConnection");
  });
}
async function choose() {
  if (!leaveEditor()) return;
  const root = await call("choose");
  s = await call("state");
  update();
  if (root) navigate("Workspace");
}
const head = (title, desc, buttons) =>
  '<div class="sectionhead"><div><h2>' +
  title +
  '</h2><p class="sub">' +
  esc(desc) +
  '</p></div><div class="buttons">' +
  buttons +
  "</div></div>";
const empty = (title, ico) =>
  '<div class="empty">' + icon(ico) + title + "</div>";
function createProject() {
  if (!leaveEditor()) return;
  popup(
    "New project",
    '<label>Parent folder</label><p class="sub">' +
      esc(s.root) +
      '</p><label>Project name<input id="project" placeholder="my-project"></label><label>Starter<select id="kind"><option value="web">HTML, CSS & JavaScript</option><option value="node">Node.js with tests</option><option value="python">Python with tests</option></select></label>',
    "Create",
    () => {
      const name = $("#project").value.trim();
      if (!/^[a-z0-9][a-z0-9_-]{0,59}$/i.test(name))
        throw Error("Use a short project name without spaces.");
      submit("create " + $("#kind").value + " project " + name);
    },
  );
}
async function workspace() {
  const root = s.root;
  html(
    "#page",
    head(
      "Workspace",
      root || "Choose a folder to explore code or create a project.",
      button("choose", "Open folder", "folder-open", !root ? "primary" : "") +
        (root
          ? button("reveal", "Explorer", "external-link") +
            button("create", "New project", "plus", "primary")
          : ""),
    ) +
      (!root
        ? empty("Open a project folder to get started.", "folder-code")
        : '<div class="split"><div class="panel"><div class="row"><h3>Files</h3>' +
          button("newFile", "New", "file-plus-2") +
          '</div><input id="filter" placeholder="Filter files"><div id="files"></div></div><div class="panel"><div class="row"><input id="fileName" placeholder="Relative file path">' +
          button("saveFile", "Save", "save", "primary") +
          '</div><textarea id="editor" spellcheck="false" placeholder="Select a file, or enter a new path and start writing."></textarea><div class="row">' +
          button("askCode", "Ask Ultron", "bot", "outline") +
          button("runTests", "Run tests", "play", "outline") +
          "</div></div></div>"),
  );
  click("choose", choose);
  if (!root) return;
  click("create", createProject);
  click("reveal", () => call("folder"));
  const files = await call("list");
  if (page !== "Workspace") return;
  let before = null,
    file = "";
  const editor = $("#editor"),
    name = $("#fileName");
  editor.oninput = () => {
    editor.dataset.dirty = editor.value === (before ?? "") ? "no" : "yes";
  };
  const open = async (f) => {
    if (
      editor.value !== (before ?? "") &&
      !confirm("Discard unsaved changes to this file?")
    )
      return;
    const content = f ? await call("read", f) : null;
    before = content;
    file = f;
    editor.value = content ?? "";
    editor.oninput();
    name.value = f;
    if (!f) name.focus();
    all("#files button").forEach((b) =>
      b.classList.toggle("active", b.textContent === f),
    );
  };
  function filter() {
    const chosen = files.filter((f) =>
      f.toLowerCase().includes($("#filter").value.toLowerCase()),
    );
    html(
      "#files",
      chosen
        .map((f) => "<button>" + icon("file-code-2") + esc(f) + "</button>")
        .join("") || '<p class="sub">No visible files</p>',
    );
    all("#files button").forEach(
      (b) => (b.onclick = () => open(b.textContent)),
    );
  }
  filter();
  $("#filter").oninput = filter;
  click("newFile", () => open(""));
  click("saveFile", async () => {
    const path = name.value.trim(),
      text = editor.value;
    await call("write", {
      root,
      file: path,
      text,
      before: path === file ? before : null,
    });
    before = text;
    editor.oninput();
    file = path;
    if (!files.includes(file)) files.push(file);
    filter();
    toast("Saved " + file);
  });
  click("askCode", () => {
    if (!navigate("Console")) return;
    input.value = file ? "Review file " + file : "Explain this project";
    input.focus();
  });
  click("runTests", () => submit("run tests"));
}
async function routines() {
  const rows = await call("routines");
  popup(
    "Routines",
    '<p class="sub">Launch a saved sequence from here or say “Run routine work”. Each desktop action is reviewed separately.</p><div id="routines">' +
      rows
        .map(
          (row) =>
            '<div class="panel"><h3>' +
            esc(row.name) +
            '</h3><p class="sub note">' +
            esc(row.text) +
            '</p><div class="buttons">' +
            button("delete" + row.id, "Remove", "trash-2") +
            button("run" + row.id, "Run", "play", "primary") +
            "</div></div>",
        )
        .join("") +
      "</div>",
    "New routine",
    () => {
      popup(
        "New routine",
        '<label>Name<input id="routineName" placeholder="Work" maxlength="48"></label><label>One local command per line<textarea id="routineText" rows="6" maxlength="2000">open VS Code\nopen browser\nsystem status</textarea></label><p class="sub">Use up to eight commands to launch apps, arrange windows, search the web, list files, run tests or check system vitals.</p>',
        "Save routine",
        async () => {
          await call("addRoutine", {
            name: $("#routineName").value.trim(),
            text: $("#routineText").value.trim(),
          });
          await routines();
          return false;
        },
      );
      return false;
    },
  );
  for (const row of rows) {
    click("run" + row.id, () => {
      modal.close();
      submit("run routine " + row.name);
    });
    click("delete" + row.id, () =>
      popup(
        "Remove " + row.name + "?",
        "This removes the saved sequence.",
        "Remove",
        async () => {
          await call("removeRoutine", row.id);
          await routines();
          return false;
        },
      ),
    );
  }
}
async function desktop() {
  html(
    "#page",
    head(
      "Desktop",
      "Select a window to inspect its accessible controls.",
      button("shot", "Screen vision", "scan-eye") +
        button("refresh", "Refresh", "refresh-cw", "primary"),
    ) +
      '<div class="split"><div class="panel" id="wins">Finding windows…</div><div class="panel" id="controls">' +
      empty("Choose a window.", "monitor") +
      "</div></div>",
  );
  $("#refresh").insertAdjacentHTML(
    "beforebegin",
    button("routinesBtn", "Routines", "workflow"),
  );
  icons();
  click("routinesBtn", routines);
  click("refresh", desktop);
  click("shot", capture);
  const wins = await call("windows");
  if (page !== "Desktop") return;
  html(
    "#wins",
    wins
      .map(
        (w) =>
          '<button class="option">' +
          icon("app-window") +
          esc(w.title) +
          "</button>",
      )
      .join("") || "No other windows found.",
  );
  all("#wins button").forEach(
    (b, i) =>
      (b.onclick = () => {
        const window = wins[i];
        all("#wins button").forEach((n) =>
          n.classList.toggle("active", n === b),
        );
        html(
          "#controls",
          "<h3>" +
            esc(window.app) +
            '</h3><p class="sub">' +
            esc(window.title) +
            '</p><div class="buttons">' +
            ["minimize", "maximize", "restore"]
              .map((a) => button(a + "Win", a))
              .join("") +
            "</div>" +
            button("inspect", "Show accessible controls", "list", "outline") +
            '<div id="targets"></div>',
        );
        const act = async (data) => {
          toast(await call("control", { ...data, window }));
          desktop();
        };
        for (const mode of ["minimize", "maximize", "restore"])
          click(mode + "Win", () => act({ mode }));
        click("inspect", async () => {
          const target = $("#targets");
          target.textContent = "Scanning controls…";
          const items = await call("controls", window);
          if (target !== $("#targets")) return;
          html(
            "#targets",
            items
              .map(
                (c) =>
                  '<button class="option">' +
                  esc(c.role) +
                  " · " +
                  esc(c.name) +
                  "</button>",
              )
              .join("") || "No supported controls. Try Screen vision.",
          );
          all("#targets button").forEach(
            (btn, n) =>
              (btn.onclick = () => {
                const control = items[n];
                if (control.role === "Edit")
                  popup(
                    "Replace text",
                    '<textarea id="replacement" rows="4"></textarea>',
                    "Review",
                    () => {
                      act({
                        mode: "invoke",
                        control,
                        text: $("#replacement").value,
                      });
                    },
                  );
                else act({ mode: "invoke", control });
              }),
          );
        });
      }),
  );
}
function memory() {
  html(
    "#page",
    head(
      "Memory",
      "Saved on this device. Share matching notes with a provider in Settings.",
      button("addNote", "Add memory", "plus", "primary"),
    ) +
      '<div id="notes"><input id="findNote" placeholder="Search memories" style="width:100%;margin-bottom:16px"><div id="matches"></div></div>',
  );
  const refresh = () => {
    const list = s.notes.filter((n) =>
      n.text.toLowerCase().includes($("#findNote").value.toLowerCase()),
    );
    html(
      "#matches",
      list
        .map(
          (n) =>
            '<div class="panel"><div><p class="note">' +
            esc(n.text) +
            '</p><p class="sub">' +
            new Date(n.stamp).toLocaleString() +
            '</p></div><button title="Forget">' +
            icon("trash-2") +
            "</button></div>",
        )
        .join("") || empty("No memories to display.", "brain"),
    );
    all("#matches button").forEach(
      (b, i) =>
        (b.onclick = () =>
          popup(
            "Forget this memory?",
            '<p class="note">' + esc(list[i].text) + "</p>",
            "Forget",
            async () => {
              s = await call("forget", list[i].id);
              refresh();
            },
          )),
    );
  };
  $("#findNote").oninput = refresh;
  refresh();
  click("addNote", () =>
    popup(
      "Add memory",
      '<label>What should Ultron remember?<textarea id="note" rows="5" maxlength="3000"></textarea></label>',
      "Save",
      async () => {
        s = await call("add", $("#note").value);
        refresh();
      },
    ),
  );
}
async function activity() {
  s = await call("state");
  if (page !== "Activity") return;
  html(
    "#page",
    head(
      "Activity",
      "Latest actions on this device.",
      button("deleteChats", "Clear chats", "trash-2") +
        button("deleteLog", "Clear log", "eraser"),
    ) +
      '<div id="events" class="panel">' +
      (s.activity
        .map(
          (a) =>
            '<div class="row">' +
            icon("activity") +
            esc(a.text) +
            "<span>" +
            new Date(a.stamp).toLocaleString() +
            "</span></div>",
        )
        .join("") || empty("No recent actions.", "activity")) +
      "</div>",
  );
  for (const [id, kind] of [
    ["deleteChats", "chat"],
    ["deleteLog", "event"],
  ])
    click(id, () =>
      popup(
        "Clear " +
          (kind === "chat" ? "saved conversations" : "activity log") +
          "?",
        "This cannot be undone.",
        "Clear",
        async () => {
          s = await call("clear", kind);
          if (kind === "chat") resetChat();
          activity();
        },
      ),
    );
}
for (const name of ["min", "max", "close", "mini"])
  click(name, () => {
    if (name !== "mini" || leaveEditor()) call(name);
  });
click("model", settings);
click("settings", settings);
click("mic", () => mic());
click("capture", capture);
click("speaker", async () => {
  s = await call("save", { ...s.settings, voice: !s.settings.voice });
  update();
  if (!s.settings.voice) call("quiet");
});
click("remove", () => {
  attached = "";
  $("#attachment").hidden = true;
  call("unshot");
});
click("recent", history);
click("history", history);
click("home", () => showChat(false));
click("fresh", resetChat);
$("#entry").onsubmit = (e) => {
  e.preventDefault();
  if (busy || listening || armed || speaking) call("stop");
  else submit(input.value);
};
input.onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    $("#entry").requestSubmit();
  }
};
input.oninput = () => {
  input.style.height = "";
  input.style.height = input.scrollHeight + "px";
};
const decide = (yes) => call("decision", { id: reviewId, yes });
click("deny", () => decide(false));
click("allow", () => decide(true));
$("#approval").oncancel = (e) => {
  e.preventDefault();
  decide(false);
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !modal.open && !$("#approval").open) call("stop");
});
document.addEventListener("click", (e) => {
  if (!s.settings.sound || !e.target.closest("button")) return;
  const a = new AudioContext(),
    osc = a.createOscillator(),
    gain = a.createGain();
  osc.frequency.value = 710;
  gain.gain.value = 0.025;
  gain.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.065);
  osc.connect(gain).connect(a.destination);
  osc.start();
  osc.stop(a.currentTime + 0.07);
  osc.onended = () => a.close();
});
window.ultron.onEvent((type, d) => {
  if (type === "stats") stats(d);
  if (type === "project") {
    s.root = d;
    update();
  }
  if (type === "mic") mic();
  if (type === "mini") {
    mini = d;
    document.body.classList.toggle("mini", d);
    if (d && page !== "Console") navigate("Console");
  }
  if (type === "progress") {
    latest = d;
    status();
  }
  if (type === "voice") {
    armed = d === "armed";
    listening = d === "listening";
    status();
  }
  if (type === "review") {
    reviewId = d.id;
    $("#approval h2").textContent = d.title;
    $("#approval pre").textContent = d.detail;
    $("#approval").showModal();
    $("#deny").focus();
  }
  if (type === "reviewed") $("#approval").close();
});
update();
stats(s.stats);
navigate("Console");
try {
  robot = boot();
} catch (e) {
  console.error(e.stack);
  toast("3D rendering unavailable. Check graphics acceleration.");
}
status();
document.body.dataset.ready = "true";
