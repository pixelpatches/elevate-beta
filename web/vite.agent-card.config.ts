import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Builds the assistant's card for AI chats to dist/agent-card/, next to the
// app (`npm run build` runs both). One classic script and one stylesheet with
// fixed names, because the Go API's page (cardPage) links to them.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { tsconfigPaths: true },
  base: './',
  publicDir: false,
  build: {
    outDir: 'dist/agent-card',
    assetsDir: '.',
    modulePreload: false,
    cssCodeSplit: false,
    rolldownOptions: {
      input: { card: 'src/features/agent-demo/claude/main.tsx' },
      output: { format: 'iife', entryFileNames: 'card.js', assetFileNames: (a) => (a.names[0]?.endsWith('.css') ? 'card.css' : '[name]-[hash][extname]') },
    },
  },
})
