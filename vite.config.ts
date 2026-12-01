import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  // GitHub Pages 项目页部署在 /IPcoonfig/ 子路径下；本地 dev/build 保持根路径
  base: process.env.GITHUB_ACTIONS ? "/IPcoonfig/" : "/",
  plugins: [vue()],
  server: { port: 5173, open: false },
});
