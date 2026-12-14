const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");

let finished = false;

function finish(code, payload) {
  if (finished) return;
  finished = true;
  process.stdout.write(`${JSON.stringify(payload)}\n`);
  app.exit(code);
}

app.whenReady().then(() => {
  ipcMain.on("measure-result", (_event, payload) => {
    finish(payload && payload.ok ? 0 : 1, payload);
  });
  const win = new BrowserWindow({
    show: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      sandbox: false,
    },
  });
  win.webContents.on("console-message", (event) => {
    const message = event.message || "";
    if (message) process.stderr.write(`${message}\n`);
  });
  win.webContents.on("did-fail-load", (_event, code, description) => {
    finish(1, { ok: false, error: `load failed ${code} ${description}` });
  });
  win.webContents.on("render-process-gone", (_event, details) => {
    finish(1, { ok: false, error: `renderer gone ${details.reason}` });
  });
  setTimeout(() => finish(1, { ok: false, error: "timed out" }), 75000);
  win.loadFile(path.join(__dirname, "measure.html"));
});
