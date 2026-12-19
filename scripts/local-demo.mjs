import { preview } from "vite";
import { createApi } from "../apps/api/src/server.ts";
const api = createApi().listen(8004, "127.0.0.1");
try {
  const web = await preview({
    preview: { host: "127.0.0.1", port: 3004, strictPort: true },
  });
  web.printUrls();
} catch (error) {
  api.close();
  throw error;
}
