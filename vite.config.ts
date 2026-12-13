import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

const proxy = { '/api/demo': { target: `http://127.0.0.1:${process.env.BACKEND_PORT || '18080'}` } }

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  server: {
    port: 3000,
    strictPort: true,
    proxy,
  },
  preview: { proxy },
})
