import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import path from "node:path"
import { defineConfig } from "vite"

const root = import.meta.dirname

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": root,
      "next/link": path.resolve(root, "lib/shims/link.tsx"),
      "next/navigation": path.resolve(root, "lib/shims/navigation.tsx"),
      "next/cache": path.resolve(root, "lib/shims/cache.ts"),
      "next/headers": path.resolve(root, "lib/shims/headers.ts"),
    },
  },
  server: {
    port: 3000,
  },
})
