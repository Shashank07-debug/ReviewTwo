import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const proxyTarget = env.VITE_PROXY_TARGET || "http://localhost:8077";

  return {
    plugins: [react()],
    server: {
      proxy: {
        "/api": {
          target: proxyTarget,
          changeOrigin: true,
          secure: true,
          timeout: 0,
          proxyTimeout: 0,
          configure: (proxy) => {
            proxy.on("proxyReq", (proxyReq, req) => {
              const accept = req.headers.accept ?? "";
              if (accept.includes("text/event-stream")) {
                // Disable upstream compression so SSE events stream without buffering
                proxyReq.setHeader("Accept-Encoding", "identity");
              }
            });
            proxy.on("proxyRes", (proxyRes) => {
              const contentType = proxyRes.headers["content-type"] ?? "";
              if (contentType.includes("text/event-stream")) {
                proxyRes.headers["cache-control"] = "no-cache";
                proxyRes.headers["x-accel-buffering"] = "no";
                delete proxyRes.headers["content-encoding"];
              }
            });
          },
        },
      },
    },
  };
});
