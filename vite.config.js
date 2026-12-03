import { defineConfig } from "vite";

// In development the leaderboard API runs separately: `node server.mjs` (port 3000).
export default defineConfig({
    server: { proxy: { "/api": "http://127.0.0.1:3000" } }
});
