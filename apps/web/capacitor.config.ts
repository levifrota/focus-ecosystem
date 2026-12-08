import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.focus.mobile',
  appName: 'Focus',
  webDir: 'dist',
  plugins: {
    // Native and web SDKs both sign in so the foreground service can read the shared session.
    FirebaseAuthentication: { skipNativeAuth: false, providers: ['google.com'] },
  },
};

export default config;
