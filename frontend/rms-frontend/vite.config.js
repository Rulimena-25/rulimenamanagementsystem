import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react({
      jsxRuntime: 'automatic'
    }),
    tailwindcss()
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5174,
    allowedHosts: ["localhost", "5175-ici281t3zuqirskd8tkhl-cb1922f8.manus.computer", "5175-iywje4ywoynj5doscvdaw-cb1922f8.manus.computer", "5175-ipgyfxs3no8uomy1zlj6k-cb1922f8.manus.computer", "5174-ifldnxsdkrp3thqhq4wm3-4d4b7aa7.manus.computer"]
  },
  preview: {
    host: '0.0.0.0',
    port: 5174,
    allowedHosts: ["localhost", "5175-ici281t3zuqirskd8tkhl-cb1922f8.manus.computer", "5175-iywje4ywoynj5doscvdaw-cb1922f8.manus.computer", "5175-ipgyfxs3no8uomy1zlj6k-cb1922f8.manus.computer", "5174-ifldnxsdkrp3thqhq4wm3-4d4b7aa7.manus.computer"]
  }
})
