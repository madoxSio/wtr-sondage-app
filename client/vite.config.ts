import { defineConfig } from "vite";

export default defineConfig({
  server: { port: 3000, host: true },
  preview: { port: 3000, host: true },
  build: {
    rollupOptions: {
      input: {
        participant: "index.html",
        animateur: "animateur.html",
      },
    },
  },
});