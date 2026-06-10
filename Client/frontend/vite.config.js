import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': {
          target: env.VITE_CRM_BACKEND_URL,
          changeOrigin: true,
          secure: false,
        },
        '/socket.io': {
          target: env.VITE_CRM_BACKEND_URL,
          changeOrigin: true,
          ws: true,
        },
        '/uploads': {
          target: env.VITE_CRM_BACKEND_URL,
          changeOrigin: true,
        },
      },
    },
  }
})
