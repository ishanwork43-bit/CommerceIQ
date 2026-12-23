import { defineConfig } from 'vite';

const target = 'http://127.0.0.1:' + (process.env.API_PORT || 4000);
const proxy = { '/api': target, '/socket.io': { target, ws: true } };

export default defineConfig({
  envDir: false,
  server: {
    proxy,
    // Keep local product photos outside Vite's file server.
    fs: { allow: ['.', '../phase-1/js', '../node_modules'] }
  },
  preview: { proxy }
});
