import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'extension',
    // Inline assets so extension doesn't need to fetch them cross-origin
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        // Deterministic filenames — no hash — easier to load in Chrome
        entryFileNames: 'assets/[name].js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name].[ext]'
      }
    }
  }
})
