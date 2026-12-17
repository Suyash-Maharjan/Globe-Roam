import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// During development the browser talks only to Vite (http://localhost:5173).
// Requests to /api are forwarded to the Express server, so cookies stay same-origin.
const api = { '/api': { target: 'http://localhost:4000', changeOrigin: false } }

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: { proxy: api },
  preview: { proxy: api },
})
