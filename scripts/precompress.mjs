// After `vite build`, write .br and .gz copies of the large text and model
// files in dist/ so server.mjs can send them compressed without per-request CPU.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, gzipSync, constants } from "node:zlib";

const root = fileURLToPath(new URL("../dist", import.meta.url));
const kinds = new Set([".js", ".mjs", ".css", ".html", ".json", ".svg", ".glb", ".wasm"]);
let before = 0, after = 0;
function walk(dir) {
    for(const name of readdirSync(dir)) {
        const file = join(dir, name);
        if(statSync(file).isDirectory()) {walk(file); continue;}
        if(!kinds.has(extname(file))) continue;
        const raw = readFileSync(file);
        if(raw.length < 1024) continue;
        const br = brotliCompressSync(raw, {params:{
            [constants.BROTLI_PARAM_QUALITY]: 9,
            [constants.BROTLI_PARAM_SIZE_HINT]: raw.length}});
        writeFileSync(file + ".br", br);
        writeFileSync(file + ".gz", gzipSync(raw, {level: 9}));
        before += raw.length; after += br.length;
    }
}
walk(root);
console.log(`precompress: ${(before/1e6).toFixed(1)} MB -> ${(after/1e6).toFixed(1)} MB (brotli)`);
