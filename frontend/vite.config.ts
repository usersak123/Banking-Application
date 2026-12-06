import path from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  // The browser talks to Vite; Vite forwards /api calls to Spring Boot, so no CORS setup is needed.
  server: { proxy: { '/api': 'http://localhost:8080' } },
})
