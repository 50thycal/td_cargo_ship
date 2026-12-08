import { Capacitor } from '@capacitor/core';
import { App } from './ui/app';
import { showConsentOnce, showHomeScreenHintOnce } from './platform/betaShare';
import { betaStyles } from './ui/betaFeedback';

// iOS Safari ignores user-scalable=no; the non-standard gesture events are the
// only reliable way to stop pinch zoom from fighting the taps.
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}

const root = document.getElementById('app');
if (!root) throw new Error('missing #app root');

async function boot(el: HTMLElement): Promise<void> {
  // The iOS app: storage moves to Preferences before the game reads it.
  let app: App | null = null;
  let ready = (): void => undefined;
  // (Never in the web beta: its bundle carries no native code at all.)
  if (!__BETA__ && Capacitor.isNativePlatform()) {
    const native = await import('./platform/native');
    await native.initNative(() => app?.background());
    ready = native.nativeReady;
  }
  app = new App(el);
  app.start();
  // The web beta: one line on first launch about the anonymous play logs.
  if (__BETA__) {
    betaStyles();
    showConsentOnce(el);
    showHomeScreenHintOnce(el);
  }
  requestAnimationFrame(() => ready());
}

void boot(root);
