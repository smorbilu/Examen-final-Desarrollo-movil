import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'gt.edu.udv.inspectaapp',
  appName: 'InspectaApp',
  webDir: 'www',
  server: {
    // Permite llamar al backend por HTTP (sin TLS) desde el WebView de Android
    androidScheme: 'http',
    cleartext: true,
  },
};

export default config;
