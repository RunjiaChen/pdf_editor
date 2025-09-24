import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
//@ts-expect-error Auto included
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
   resolve: {
     alias: {
      //@ts-expect-error Auto included
      '@': path.resolve(__dirname, 'src'),
    },
  },
  plugins: [
    react(),
    tailwindcss()
  ],
})
