import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.p2pmessenger.mobile',
  appName: 'Konvo',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
