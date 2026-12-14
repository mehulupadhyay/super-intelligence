import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const electron = require("electron");
const here = path.dirname(fileURLToPath(import.meta.url));

test("the live audio engine keeps each ear's music and its own tone", { timeout: 90000 }, async () => {
  const child = spawn(electron, [path.join(here, "measure-main.cjs")], {
    cwd: path.join(here, ".."),
  });
  let out = "";
  let err = "";
  child.stdout.on("data", (chunk) => { out += chunk; });
  child.stderr.on("data", (chunk) => { err += chunk; });
  const timer = setTimeout(() => child.kill(), 80000);
  const code = await new Promise((resolve) => child.on("exit", resolve));
  clearTimeout(timer);
  const line = out.trim().split(/\n/).filter((item) => item.startsWith("{")).at(-1);
  assert.ok(line, `no measurement\n${err}\n${out}`);
  const payload = JSON.parse(line);
  assert.equal(code, 0, `${err}\n${JSON.stringify(payload, null, 2)}`);
  assert.equal(payload.ok, true, JSON.stringify(payload.failures));
  assert.ok(payload.left200over500 > 100);
  assert.ok(payload.right500over200 > 100);
  assert.ok(payload.rate48left200over500 > 100);
  assert.equal(payload.recordingCount, 5);
  assert.ok(payload.ducked >= 3, JSON.stringify(payload.recordings));
});
