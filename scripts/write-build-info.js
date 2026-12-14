import { execSync } from "node:child_process";
import fs from "node:fs";

const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
let sha = "";
try {
  sha = execSync("git rev-parse HEAD", { encoding: "utf8" }).trim();
} catch {
  sha = "";
}
fs.mkdirSync("electron", { recursive: true });
fs.writeFileSync("electron/build-info.json", `${JSON.stringify({
  version: pkg.version,
  sha,
  repo: "mehulupadhyay/super-intelligence",
}, null, 2)}\n`);
