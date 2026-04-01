import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      "/data": "http://localhost:4000",
      "/reconcile": "http://localhost:4000",
      "/health": "http://localhost:4000",
    },
  },
});

