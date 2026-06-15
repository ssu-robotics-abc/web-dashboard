import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: ['ssu-abc-store-kiosk.ssammwu.info', 'ssu-abc-store-dashboard.ssammwu.info'],
  },
});
