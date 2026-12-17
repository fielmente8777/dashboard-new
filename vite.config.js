import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // the same variable (and default) as src/config/env.js
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const coreApiUrl = env.VITE_CORE_API_URL || "https://nexon.eazotel.com";

  return {
    plugins: [react(), tailwindcss()],
    base: "/",
    server: {
      port: 3000,
      proxy: {
        // Add proxy rules if you're making API requests
        "/api": {
          target: coreApiUrl,
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path.replace(/^\/api/, ""),
        },
        // npm run dev only: gian-new (gn.eazotel.com) allows only the live
        // dashboard's origin, so localhost calls are blocked by CORS. To use it
        // locally set VITE_APP_API_URL=http://localhost:3000/gn-api in
        // .env.development.local; this forwards those calls server-side.
        "/gn-api": {
          target: "https://gn.eazotel.com",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/gn-api/, ""),
          // a request without an Origin header is a server-to-server call for its CORS check
          configure: (proxy) => proxy.on("proxyReq", (proxyReq) => proxyReq.removeHeader("origin")),
        },
      },
      allowedHosts: true,
      hmr: {
        overlay: false, // Disable HMR overlay to prevent errors
      },
    },
    optimizeDeps: {
      exclude: ["@react-oauth/google"], // Add this if needed
    },
  };
});
