// Gives the path of a Chrome for Testing to run the tests with (branded Chrome
// no longer loads unpacked extensions from the command line).
// CHROME_PATH wins; else the copy in .cache/chrome; else it downloads the
// current stable one there. It unzips with the system's tool: the zip has
// symlinks that some JS unzippers drop, which breaks Chrome on macOS.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const cacheDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  ".cache",
  "chrome"
);

const platform = {
  "darwin-arm64": "mac-arm64",
  "darwin-x64": "mac-x64",
  "linux-x64": "linux64",
  "win32-x64": "win64",
}[`${process.platform}-${process.arch}`];

const exeInZip = {
  "mac-arm64":
    "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
  "mac-x64":
    "chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
  linux64: "chrome-linux64/chrome",
  win64: "chrome-win64/chrome.exe",
}[platform];

export async function getChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  if (!platform)
    throw new Error(
      `No Chrome for Testing for ${process.platform}-${process.arch}`
    );

  const cached = fs.existsSync(cacheDir)
    ? fs.readdirSync(cacheDir).sort().reverse()
    : [];
  for (const version of cached) {
    const exe = path.join(cacheDir, version, exeInZip);
    if (fs.existsSync(exe)) return exe;
  }

  const index = await fetch(
    "https://googlechromelabs.github.io/chrome-for-testing/last-known-good-versions-with-downloads.json"
  ).then((r) => r.json());
  const stable = index.channels.Stable;
  const { url } = stable.downloads.chrome.find((d) => d.platform === platform);
  const dir = path.join(cacheDir, stable.version);
  fs.mkdirSync(dir, { recursive: true });
  const zip = path.join(dir, "chrome.zip");
  console.log(`Downloading Chrome for Testing ${stable.version}...`);
  fs.writeFileSync(zip, Buffer.from(await (await fetch(url)).arrayBuffer()));
  if (process.platform === "darwin")
    execFileSync("ditto", ["-x", "-k", zip, dir]);
  else if (process.platform === "win32")
    execFileSync("tar", ["-xf", zip, "-C", dir]);
  else execFileSync("unzip", ["-q", zip, "-d", dir]);
  fs.unlinkSync(zip);
  return path.join(dir, exeInZip);
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  console.log(await getChrome());
