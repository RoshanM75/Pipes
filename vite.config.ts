import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  root: 'src',
  publicDir: '../public',
  base: './',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    assetsDir: 'site',
    license: { fileName: 'site/THIRD-PARTY-NOTICES.md' },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/lucide-react/')) return 'icons'
          if (id.includes('/three/build/three.core')) return 'geometry'
          if (id.includes('/three/build/')) return 'webgl'
          if (id.includes('/react-dom/')) return 'react-dom'
        },
      },
    },
  },
})
