import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Local dev: forward /api to the Go server (`go run ./cmd/api` in /api).
    // On Vercel the same path is routed by vercel.json.
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
})
