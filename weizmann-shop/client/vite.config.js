import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: 'client',
  base: '/beit-vitzuv/',
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true },
  server: { port: 5190, proxy: { '/beit-vitzuv/api': 'http://localhost:4190', '/beit-vitzuv/app': 'http://localhost:4190' } },
});
