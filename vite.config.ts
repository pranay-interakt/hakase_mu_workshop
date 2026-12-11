import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// The pages talk to the API only over HTTP. By default they call /api on
// their own address, and `npm run dev` and `npm start` pass /api on to the
// backend (API_PROXY, default http://127.0.0.1:8040). To call an API on
// another address instead, build with VITE_API_URL set.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const proxy = { "/api": { target: env.API_PROXY || "http://127.0.0.1:8040", changeOrigin: false } };
  return {
    plugins: [react()],
    server: { host: env.HOST || "127.0.0.1", port: Number(env.PORT || 5180), strictPort: true, proxy },
    preview: { host: env.HOST || "0.0.0.0", port: Number(env.PORT || 4180), strictPort: true, proxy },
    build: { outDir: "dist", sourcemap: false, chunkSizeWarningLimit: 600 },
  };
});
