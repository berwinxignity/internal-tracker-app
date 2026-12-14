import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    // The backend (backend/, npm run dev). The browser calls /api on this same address.
    proxy: { '/api': 'http://127.0.0.1:4000' },
  },
})
