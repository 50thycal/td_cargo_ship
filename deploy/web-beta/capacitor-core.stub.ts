// The web beta's stand-in for @capacitor/core (vite.config.ts, --mode beta):
// the beta is never a native app, so main.ts's platform check needs no
// Capacitor runtime in the bundle.
export const Capacitor = {
  isNativePlatform: (): boolean => false,
};
