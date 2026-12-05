import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' deixa o build funcionar em qualquer hospedagem estática (ainda não decidida)
export default defineConfig({
  base: './',
  plugins: [react()],
})
