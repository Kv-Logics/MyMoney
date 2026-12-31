import { Capacitor, registerPlugin } from '@capacitor/core';

export const isNative = Capacitor.isNativePlatform();

const OpeningScreen = registerPlugin('OpeningScreen');
// Same as SplashScreen.launchFadeOutDuration in capacitor.config.json
const SPLASH_FADE = 150;

/** How far the page's centre sits from the screen's centre, where Android draws the logo. */
export async function logoOffset() {
  if (!isNative) return 0;
  try {
    return (await OpeningScreen.logoOffset()).y;
  } catch {
    return 0;
  }
}

/** Fades Android's opening screen out and resolves when it is gone. */
export async function hideSplash() {
  if (!isNative) return;
  try {
    const { SplashScreen } = await import('@capacitor/splash-screen');
    await SplashScreen.hide();
    await new Promise((resolve) => setTimeout(resolve, SPLASH_FADE));
  } catch (err) {
    console.warn('Opening screen note:', err);
  }
}

export async function initCapacitor({ onBackPress }) {
  if (!isNative) return;

  try {
    const { App } = await import('@capacitor/app');

    // Hardware Back button handling
    App.removeAllListeners();
    App.addListener('backButton', ({ canGoBack }) => {
      if (onBackPress && typeof onBackPress === 'function') {
        const handled = onBackPress();
        if (handled) return;
      }
      if (canGoBack) {
        window.history.back();
      } else {
        App.exitApp();
      }
    });
  } catch (err) {
    console.warn('Capacitor native initialization note:', err);
  }
}

export async function updateNativeStatusBar(theme, isOpening = false) {
  if (!isNative) return;
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    const isDark = theme === 'dark';
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setStyle({
      style: isDark || isOpening ? Style.Dark : Style.Light
    });
    await StatusBar.setBackgroundColor({
      color: isOpening ? '#063f2f' : isDark ? '#0b0c0e' : '#f8fafc'
    });
  } catch (err) {
    console.warn('Status bar update note:', err);
  }
}

