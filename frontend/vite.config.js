import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // Serves the dev server over HTTPS with a self-signed certificate.
    // Browsers only allow microphone access (getUserMedia) on HTTPS or localhost,
    // so this is required for sound attendance to work from a phone on the LAN.
    basicSsl(),
  ],
  server: {
    host: true, // listen on all interfaces so phones on the same Wi-Fi can connect
    port: 3000,
    strictPort: true,
    // Vite rejects requests for unknown host names. Allow the temporary public
    // addresses created by `cloudflared tunnel --url ...` (used for demos).
    allowedHosts: ['.trycloudflare.com'],
    // Forward API calls to Django. The browser only talks to https://<host>:3000,
    // which avoids mixed-content blocking (HTTPS page calling an HTTP API).
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
})
