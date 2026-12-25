import { Capacitor } from '@capacitor/core';

export const isNative = Capacitor.isNativePlatform();

export async function initCapacitor({ onBackPress }) {
  if (!isNative) return;

  try {
    const { SplashScreen } = await import('@capacitor/splash-screen');
    const { App } = await import('@capacitor/app');

    // 1. Hide splash screen smoothly
    await SplashScreen.hide();

    // 2. Hardware Back button handling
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

