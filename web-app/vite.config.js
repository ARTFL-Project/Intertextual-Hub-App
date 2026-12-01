import { fileURLToPath, URL } from "node:url";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

const api = process.env.HUB_ORIGIN || "https://intertextual-hub.uchicago.edu";

const js = "intertextual-hub/js/[name]-[hash].js";
const output = {
    entryFileNames: js,
    chunkFileNames: js,
    assetFileNames: (asset) =>
        asset.names.some((name) => name.endsWith(".css"))
            ? "intertextual-hub/css/[name]-[hash][extname]"
            : "intertextual-hub/img/[name]-[hash][extname]",
};

export default defineConfig({
    plugins: [vue()],
    base: "/",
    resolve: {
        alias: {
            "@": fileURLToPath(new URL("./src", import.meta.url)),
            "@config": fileURLToPath(new URL("../config", import.meta.url)),
        },
    },
    css: {
        preprocessorOptions: {
            scss: { quietDeps: true, silenceDeprecations: ["import", "global-builtin", "color-functions", "if-function"] },
        },
    },
    build: {
        assetsInlineLimit: 0,
        rolldownOptions: { output },
    },
    worker: {
        format: "es",
        rolldownOptions: { output },
    },
    server: {
        fs: { allow: [".."] },
        proxy: Object.fromEntries(
            ["/intertextual-hub-api", "/topologic-api", "/philologic"].map((path) => [
                path,
                { target: api, changeOrigin: true },
            ])
        ),
    },
    test: {
        environment: "jsdom",
        include: ["tests/**/*.test.js"],
    },
});
