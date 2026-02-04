import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0', // Allow access from network (accessible from other devices)
    open: '/', // Auto-open browser to the root path when dev server starts
    strictPort: false, // Allow using another port if default port is busy
  },
})

