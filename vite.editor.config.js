import { defineConfig } from "vite";

export default defineConfig({
    build: {
        outDir: "dist-editor",
        minify: false,
        lib: { entry: "carnival-crackshot.mjs", formats: ["es"], fileName: () => "carnival-crackshot.mjs" },
        rollupOptions: { external: ["playcanvas"] }
    }
});
