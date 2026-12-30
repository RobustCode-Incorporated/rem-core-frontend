import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import cesium from 'vite-plugin-cesium'

// A preview never calls the production address written in .env: its /api calls go through vercel.json.
if (process.env.VERCEL_ENV === 'preview') process.env.VITE_API_URL = '/api'

// https://vite.dev/config/
export default defineConfig({
  // cesium(): required to embed the prototype globe (Cesium's static
  // assets/workers) — see src/components/GevGlobeMap.vue.
  plugins: [vue(), cesium()],
})
