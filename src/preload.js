const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("ultron", {
  invoke: (channel, data) => ipcRenderer.invoke("ultron", channel, data),
  onEvent: (fn) => ipcRenderer.on("event", (_, type, data) => fn(type, data)),
});
