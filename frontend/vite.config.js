import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 3000,
    watch: {
        usePolling: true
    }
  },
  // Đảm bảo build ra thư mục 'dist' (mặc định là vậy, nhưng cứ thêm cho chắc)
  build: {
    outDir: 'dist',
  }
})