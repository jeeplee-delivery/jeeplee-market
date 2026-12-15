import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.jeeplee.market',
  appName: 'جيب لي للتوصيل',
  webDir: 'out',
  backgroundColor: '#09090B',
  server: { androidScheme: 'https' },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: '#09090B',
      showSpinner: false,
    },
  },
};

export default config;
