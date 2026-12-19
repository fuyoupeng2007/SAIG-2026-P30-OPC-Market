import { existsSync } from "node:fs";
import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
const server = {
  host: "0.0.0.0",
  port: 3004,
  strictPort: true,
  proxy: { "/api": { target: "http://127.0.0.1:8004", xfwd: true } },
};
export default defineConfig({
  root: "apps/web",
  plugins: [
    tailwind(),
    {
      name: "order-30-preview",
      configurePreviewServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (
            req.url &&
            /^\/s\/30(?:\/shop\/[\w-]+)?\/?(?:\?|$)/.test(req.url) &&
            existsSync("apps/web/dist/s/30.html")
          )
            req.url = "/s/30.html";
          next();
        });
      },
    },
  ],
  server,
  preview: server,
});
