import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Same-origin in dev so face/liveness requests reach the AI services (avoids CORS + wrong host)
      '/api/face': { target: 'http://localhost:8004', changeOrigin: true, rewrite: (path) => path.replace(/^\/api\/face/, '') },
      '/api/liveness': { target: 'http://localhost:8005', changeOrigin: true, rewrite: (path) => path.replace(/^\/api\/liveness/, '') },
    },
  },
})
