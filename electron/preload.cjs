const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("superIntelligence", {
  version: "1.0.0",
});
