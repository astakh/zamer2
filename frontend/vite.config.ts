// frontend/vite.config.ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      // Прокси для API
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true
      },
      // 🔑 Прокси для загруженных файлов
      '/uploads': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
        // Не преобразуем путь, оставляем /uploads/... как есть
        rewrite: (path) => path
      }
    }
  }
})