import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // relative asset paths: works from any sub-path (GitHub Pages, a folder, …)
  server: { port: 5175, strictPort: true, watch: { ignored: ['**/.render/**', '**/clips/**'] } },
  build: { target: 'es2022', sourcemap: true },
  test: { environment: 'node', include: ['tests/**/*.test.js'] },
});
