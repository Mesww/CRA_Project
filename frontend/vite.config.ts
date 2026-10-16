import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
const port = process.env.PORT ? parseInt(process.env.PORT) : 5173
// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: port,
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
