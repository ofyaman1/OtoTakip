import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Pencereler (Modal) react-dom'dan createPortal kullanır; baştan paketlenince geliştirme sunucusu yarıda yeniden paketlemez
  optimizeDeps: { include: ['react-dom', 'react-dom/client'] },
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': 'http://localhost:3001' },
  },
})
