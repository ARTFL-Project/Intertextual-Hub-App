import { fileURLToPath, URL } from "node:url";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

const api = process.env.HUB_ORIGIN || "https://intertextual-hub.uchicago.edu";

export default defineConfig({
    plugins: [vue()],
    base: "/topologic/",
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
        assetsDir: "assets",
        assetsInlineLimit: 0,
    },
    server: {
        fs: { allow: [".."] },
        proxy: Object.fromEntries(
            ["/topologic-api", "/philologic", "/intertextual-hub-api"].map((path) => [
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
