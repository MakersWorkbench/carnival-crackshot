// Builds the OpenGame jam version into "../release preview": the whole game, with leaderboards on
// OpenGame (og-scoreboard.js). Run from game/ with `npm run build:preview`.
// Like npm run build it writes models/manifest.json first, so the loading bar knows every byte from the start.
// No .br/.gz copies: those are for our own server.mjs, and OpenGame serves the plain files.
import { execSync } from "node:child_process";
import { copyFileSync } from "node:fs";
execSync("node scripts/model-manifest.mjs", { stdio: "inherit" });
execSync('npx vite build --base=./ --outDir "../release preview" --emptyOutDir', { stdio: "inherit", env: { ...process.env, VITE_RELEASE_PREVIEW: "1" } });
copyFileSync("release-preview.opengame.json", "../release preview/opengame.json");
console.log("jam build ready: ../release preview");
