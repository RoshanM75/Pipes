import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  build: {
    license: { fileName: 'THIRD-PARTY-NOTICES.md' },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/three/build/three.core')) return 'geometry'
          if (id.includes('/three/build/')) return 'webgl'
          if (id.includes('/react-dom/')) return 'react-dom'
        },
      },
    },
  },
})
