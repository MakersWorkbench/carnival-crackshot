import { defineConfig } from "vite";

// In development the leaderboard API runs separately: `node server.mjs` (port 3000, or API_PORT).
export default defineConfig({
    server: { proxy: { "/api": "http://127.0.0.1:" + (process.env.API_PORT || 3000) } }
});
