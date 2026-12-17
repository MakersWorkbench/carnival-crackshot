// Start a separate Edge graphics process even if the user's usual browser
// fell back to Windows software rendering. Keep its local saves between runs.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";

const port = "4393";
const base = "http://127.0.0.1:" + port;
const edge = [process.env["ProgramFiles(x86)"], process.env.ProgramFiles, process.env.LOCALAPPDATA]
    .filter(Boolean).map(dir => join(dir, "Microsoft", "Edge", "Application", "msedge.exe")).find(existsSync);
if (!edge) throw Error("Microsoft Edge could not be found.");
const profile = join(process.env.LOCALAPPDATA, "Carnival Crackshot", "Edge");
async function ready() {
    try {
        const page = await fetch(base, { signal: AbortSignal.timeout(1000) });
        if (page.ok && (await page.text()).includes("<title>Carnival Crackshot</title>")) return true;
    } catch { return false; }
    throw Error("Another application is using port " + port);
}
if (!await ready()) {
    if (!existsSync("dist/index.html")) throw Error("Build the game first with npm run build.");
    const server = spawn(process.execPath, ["server.mjs"], {
        detached: true, windowsHide: true, stdio: "ignore",
        env: { ...process.env, PORT: port, DATABASE_URL: "", LEADERBOARD_FILE: join(profile, "..", "scores.json") }
    });
    server.unref();
    for (let i = 0; i < 50 && !await ready(); i++) await wait(100);
    if (!await ready()) throw Error("The local game server did not start.");
}
spawn(edge, [
    "--user-data-dir=" + profile, "--no-first-run", "--no-default-browser-check",
    "--enable-gpu", "--use-angle=d3d11", "--app=" + base + "/?fps"
], { detached: true, stdio: "ignore" }).unref();
