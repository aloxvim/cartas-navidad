import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { mockApi } from './dev/mock-api.ts'

// https://vite.dev/config/
//
// En desarrollo (pnpm dev) hay dos opciones para la API:
//  - Por defecto: una API simulada en memoria (dev/mock-api.ts), sin PHP ni MySQL.
//  - Si tienes PHP en local: API_PHP=http://localhost:8000 pnpm dev
//    y Vite redirige /api/... a ese servidor PHP.
const apiPhp = process.env.API_PHP

export default defineConfig({
  base: './', // rutas relativas: funciona tanto en la raíz como en una subcarpeta
  plugins: [react(), tailwindcss(), ...(apiPhp ? [] : [mockApi()])],
  server: apiPhp ? { proxy: { '/api': apiPhp } } : {},
})
