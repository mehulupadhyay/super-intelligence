const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("superIntelligence", {
  version: "1.2.2",
  getBuild: () => ipcRenderer.invoke("build-info"),
  checkUpdate: () => ipcRenderer.invoke("check-update"),
  installUpdate: () => ipcRenderer.invoke("install-update"),
  openExternal: (url) => ipcRenderer.invoke("open-external", url),
});
