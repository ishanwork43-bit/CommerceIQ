import { defineConfig } from 'vite';

const proxy = { '/api': 'http://127.0.0.1:' + (process.env.API_PORT || 4000) };

export default defineConfig({
  envDir: false,
  server: {
    proxy,
    // Keep local product photos outside Vite's file server.
    fs: { allow: ['.', '../phase-1/js', '../node_modules'] }
  },
  preview: { proxy }
});
