import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// index.html uses %VITE_SITE_URL% for the link-preview image. Vite leaves the
// placeholder as literal text when the variable is missing, so default it to ''
// (a relative path then: harmless, just no preview picture).
process.env.VITE_SITE_URL = (process.env.VITE_SITE_URL ?? '').replace(/\/$/, '')

// Fixed ports so this project never collides with the other local apps
// (wedding: 5180/5181, demo-invite: 5190/5191).
export default defineConfig({
  plugins: [react()],
  server: { port: 5200, strictPort: true },
  preview: { port: 5201, strictPort: true },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/,
            },
            { name: 'supabase', test: /node_modules[\\/](@supabase|iceberg-js|tslib)[\\/]/ },
            { name: 'query', test: /node_modules[\\/]@tanstack[\\/]/ },
            { name: 'gsap', test: /node_modules[\\/]gsap[\\/]/ },
          ],
        },
      },
    },
  },
})
