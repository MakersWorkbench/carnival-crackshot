// Builds the jam release preview into "../release preview": Midway 1 plus Too Tired and Target Darts,
// with leaderboards on OpenGame (og-scoreboard.js). Run from game/ with `npm run build:preview`.
import { execSync } from "node:child_process";
import { copyFileSync } from "node:fs";
execSync('npx vite build --base=./ --outDir "../release preview" --emptyOutDir', { stdio: "inherit", env: { ...process.env, VITE_RELEASE_PREVIEW: "1" } });
copyFileSync("release-preview.opengame.json", "../release preview/opengame.json");
console.log("release preview ready: ../release preview");
