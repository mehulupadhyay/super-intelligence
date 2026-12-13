const { app, BrowserWindow, session } = require("electron");
const fs = require("fs");
const os = require("os");
const path = require("path");

if (process.env.SUPERINTELLIGENCE_SMOKE === "1") {
  app.disableHardwareAcceleration();
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1100,
    minHeight: 720,
    backgroundColor: "#120e0c",
    title: "Super Intelligence",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (process.env.ELECTRON_DEV === "1") {
    window.loadURL("http://127.0.0.1:5173");
  } else {
    window.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  }

  if (process.env.SUPERINTELLIGENCE_SMOKE === "1") {
    const logPath = path.join(os.tmpdir(), "super-intelligence-smoke.txt");
    const shotPath = path.join(os.tmpdir(), "super-intelligence-smoke.png");
    const notes = [];
    window.webContents.on("console-message", (event) => {
      notes.push(`${event.level}: ${event.message}`);
    });
    window.webContents.on("did-fail-load", (_event, code, description) => {
      notes.push(`fail ${code} ${description}`);
    });
    window.webContents.on("did-finish-load", () => {
      setTimeout(async () => {
        let text = "";
        try {
          text = await window.webContents.executeJavaScript(`(async () => {
            const line = document.querySelector(".safety-line");
            const canvas = document.querySelector("canvas");
            const style = line ? getComputedStyle(line).color : "missing";
            const gl = canvas && (canvas.getContext("webgl2") || canvas.getContext("webgl"));
            let pixels = "no-gl";
            if (gl) {
              const w = gl.drawingBufferWidth;
              const h = gl.drawingBufferHeight;
              const spots = [[w * 0.35, h * 0.55], [w * 0.5, h * 0.6], [w * 0.62, h * 0.5]];
              pixels = spots.map(([x, y]) => {
                const px = new Uint8Array(4);
                gl.readPixels(x | 0, y | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
                return Array.from(px).join(",");
              }).join(" | ");
            }
            const play = document.querySelector(".play");
            const rect = play.getBoundingClientRect();
            return JSON.stringify({
              style,
              sheets: document.styleSheets.length,
              canvas: canvas ? canvas.width + "x" + canvas.height : "none",
              pixels,
              x: Math.round(rect.left + rect.width / 2),
              y: Math.round(rect.top + rect.height / 2),
              label: play.textContent
            });
          })()`);
          const info = JSON.parse(text);
          window.webContents.sendInputEvent({ type: "mouseDown", x: info.x, y: info.y, button: "left", clickCount: 1 });
          window.webContents.sendInputEvent({ type: "mouseUp", x: info.x, y: info.y, button: "left", clickCount: 1 });
          await new Promise((resolve) => setTimeout(resolve, 400));
          const modalText = await window.webContents.executeJavaScript(`(() => {
            const modal = document.querySelector(".modal");
            const start = document.querySelector(".solid");
            const before = start ? String(start.disabled) : "no-start";
            const box = document.querySelector(".agree input");
            if (box) box.click();
            const startAgain = document.querySelector(".solid");
            const after = startAgain ? String(startAgain.disabled) : "no-start";
            return ["before " + before, "after " + after, modal ? modal.innerText : "NO MODAL"].join("\\n");
          })()`);
          text = `${JSON.stringify(info, null, 2)}\n${modalText}`;
        } catch (error) {
          notes.push(`text ${error.message}`);
        }
        try {
          const image = await window.webContents.capturePage();
          fs.writeFileSync(shotPath, image.toPNG());
          notes.push(`shot ${shotPath} ${image.getSize().width}x${image.getSize().height}`);
        } catch (error) {
          notes.push(`shot-error ${error.message}`);
        }
        fs.writeFileSync(logPath, `${text}\n---\n${notes.join("\n")}\n`);
        app.exit(0);
      }, 8000);
    });
  }
  return window;
}

app.whenReady().then(() => {
  if (process.env.ELECTRON_DEV !== "1") {
    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          "Content-Security-Policy": [
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'",
          ],
        },
      });
    });
  }
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("second-instance", () => {
  const [window] = BrowserWindow.getAllWindows();
  if (!window) return;
  if (window.isMinimized()) window.restore();
  window.focus();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
