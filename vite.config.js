// © 2026 Domen Arnuš. Vse pravice pridržane.
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react(), {
    // Obvestilo o avtorju ostane tudi v zgrajenih datotekah
    name: 'avtor',
    generateBundle(_, kosi) {
      const avtor = '/*! StudyOS, © 2026 Domen Arnuš. Vse pravice pridržane. */\n'
      for (const k of Object.values(kosi)) {
        if (k.type === 'chunk') k.code = avtor + k.code
        else if (k.fileName.endsWith('.css')) k.source = avtor + k.source
      }
    },
  }],
  server: {
    port: 5173,
    strictPort: true,
    // V dev načinu preusmeri /api klice na Express backend (port 5000).
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
  build: {
    chunkSizeWarningLimit: 1000,
  },
})
