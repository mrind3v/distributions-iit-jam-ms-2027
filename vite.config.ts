import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: mode === 'production' ? '/distributions-iit-jam-ms-2027/' : '/',
  build: {
    target: 'es2022',
    outDir: 'dist',
    sourcemap: false,
  },
}));
