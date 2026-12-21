import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // This is a build target, never a runtime platform or account check.
  define: {
    __WEB_ADMIN__: JSON.stringify(process.env.COACHFIT_BUILD_TARGET !== 'ios'),
  },
  plugins: [react()],
  publicDir: 'public',
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'supabase-vendor': ['@supabase/supabase-js'],
        },
      },
    },
  },
})
