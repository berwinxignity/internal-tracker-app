import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { basicSecurityHeaders, pageSecurityHeaders } from './securityHeaders'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    headers: basicSecurityHeaders,
    // The backend (backend/, npm run dev). The browser calls /api on this same address.
    proxy: { '/api': 'http://127.0.0.1:4000' },
  },
  // The built app (npm run preview), with the rules production needs. It uses the same /api proxy.
  preview: { headers: pageSecurityHeaders },
  build: { sourcemap: false },
})
