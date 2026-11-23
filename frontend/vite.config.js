import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // listen on all interfaces (IPv4 + IPv6) so cloudflared can always reach it
    port: 3000,
    strictPort: true,
    // Vite rejects requests for unknown host names. Allow the temporary public
    // HTTPS addresses created by `cloudflared tunnel --url http://localhost:3000`.
    // Phones must use the tunnel: microphone access requires HTTPS (or localhost).
    allowedHosts: ['.trycloudflare.com'],
    // Forward API calls to Django, so the browser (and the tunnel) only ever
    // talk to port 3000. Django on port 8000 is never exposed directly.
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
})
