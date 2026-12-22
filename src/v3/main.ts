import { Capacitor } from '@capacitor/core';
import { App } from './ui/app';
import { applyDeviceMarks, shareSessionOnLaunch, showConsentOnce, showDeviceMark, showHomeScreenHintOnce, toCanonicalHost, watchErrors } from './platform/betaShare';
import { betaStyles } from './ui/betaFeedback';
import { initCrazyGames } from './platform/crazygames';
import { applyBountyParam, bountyHandle } from './platform/bounty';
import { openBountySheet } from './ui/bountyUi';

// iOS Safari ignores user-scalable=no; the non-standard gesture events are the
// only reliable way to stop pinch zoom from fighting the taps.
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}

const root = document.getElementById('app');
if (!root) throw new Error('missing #app root');

async function boot(el: HTMLElement): Promise<void> {
  // The web build: a new visitor on the old address goes to the current one
  // (one player, one address), and ?owner=1 / ?test=1 mark this device.
  let mark: ReturnType<typeof applyDeviceMarks> = null;
  // ?bounty=POIDH1599 tags this device's runs with a playtest bounty
  // (docs/BOUNTY.md).
  let tagged: string | null = null;
  if (__BETA__ && !__CRAZYGAMES__) {
    if (toCanonicalHost()) return;
    mark = applyDeviceMarks();
    tagged = applyBountyParam();
  }
  // The iOS app: storage moves to Preferences before the game reads it.
  let app: App | null = null;
  let ready = (): void => undefined;
  // (Never in the web beta: its bundle carries no native code at all.)
  if (!__BETA__ && Capacitor.isNativePlatform()) {
    const native = await import('./platform/native');
    await native.initNative(() => app?.background());
    ready = native.nativeReady;
  }
  // The web beta: script errors are reported (with play data on) from
  // before the game starts, so a crash on load shows up too.
  if (__BETA__ && !__CRAZYGAMES__) watchErrors(() => app?.where() ?? {});
  app = new App(el);
  app.start();
  // The web beta: one line on first launch about the anonymous play logs.
  // The CrazyGames build: the portal's SDK, and none of the beta's sharing.
  if (__CRAZYGAMES__) {
    const live = app;
    void initCrazyGames(() => live.inPlay());
  } else if (__BETA__) {
    shareSessionOnLaunch();
    betaStyles();
    showConsentOnce(el);
    showHomeScreenHintOnce(el);
    if (mark) showDeviceMark(el, mark);
    // A bounty link and no handle yet: ask for it once, before the first run.
    if (tagged && !bountyHandle()) openBountySheet(el);
  }
  requestAnimationFrame(() => ready());
}

void boot(root);
