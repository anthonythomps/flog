import { defineConfig } from "vite";
export default defineConfig({
  base: "./",
  server: { host: "::", allowedHosts: ["anthomps-mac.local"] },
  preview: { host: "::", allowedHosts: ["anthomps-mac.local"] },
});
