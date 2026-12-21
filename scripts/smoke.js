const fs = require("node:fs"),
  path = require("node:path");
const assert = require("node:assert/strict");
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports = async function (win, dir, root) {
  const { testProject } = require("../src/project");
  const result = await testProject(root, "node");
  assert.match(result, /^Passed/);
  const js = (t) => win.webContents.executeJavaScript(t);
  const ready = async (expr) => {
    for (let i = 0; i < 60; i++) {
      if (await js(expr)) return;
      await delay(200);
    }
    throw Error("Timed out: " + expr);
  };
  const click = (id) => js("document.getElementById('" + id + "').click()");
  const output = process.defaultApp ? dir : path.resolve(dir, "../../..");
  const shot = async (id) => {
    await delay(800);
    win.webContents.invalidate();
    await win.webContents.capturePage();
    await delay(650);
    fs.writeFileSync(
      path.join(output, id + ".png"),
      (await win.webContents.capturePage()).toPNG(),
    );
  };
  await ready("document.body.dataset.ready");
  await shot("preview");
  await ready("document.querySelector('#robot canvas')");
  await js("document.querySelector('#input').value='twenty plus seven'");
  await click("send");
  await ready("document.querySelector('#messages').textContent.includes('27')");
  await js("document.querySelector('#input').value='open calculator'");
  await click("send");
  await ready("document.querySelector('#approval').open");
  await js("window.ultron.invoke('stop')");
  await ready(
    "document.querySelector('#messages').textContent.includes('Task stopped')",
  );
  await click("home");
  await click("Memory");
  await click("addNote");
  await js("document.querySelector('#note').value='Remember this test'");
  await click("confirm");
  await ready(
    "document.querySelector('#notes').textContent.includes('Remember this test')",
  );
  await click("Workspace");
  await ready("document.querySelector('#files button')");
  await js("document.querySelector('#files button').click()");
  await ready("document.querySelector('#editor').value.length");
  await shot("workspace");
  await click("Activity");
  await delay(200);
  await click("Console");
  win.setSize(960, 660);
  await shot("small");
  await click("settings");
  await shot("settings");
  await click("cancel");
  await click("mini");
  await shot("mini");
  if (require("../src/offline").available()) {
    const answer = await js("window.ultron.invoke('testConnection')");
    console.log("Offline model:", answer.slice(0, 120));
    assert.ok(answer.length > 0);
  }
  console.log("Smoke passed");
};
