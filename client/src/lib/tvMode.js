import { useEffect, useState } from 'react';

const TV_UA_RE =
  /Tizen|SMART-TV|SmartTV|Web0S|webOS|NetCast|Android.*TV|GoogleTV|BRAVIA|SHIELD|MIBOX|AFT[A-Z]|TV Bro|Odin|Hisense|VIDAA|Vizio|CrKey|Xbox|PlayStation|HbbTV/i;

const TV_MODE_KEY = 'narmax:tv_mode';

function readStoredTvPref() {
  try {
    const val = window.localStorage.getItem(TV_MODE_KEY);
    if (val === 'on' || val === 'off') return val;
  } catch {
    // Ignore storage restriction on Smart TVs
  }
  return null;
}

export function isDetectedTvDevice() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const ua = navigator.userAgent || '';
  if (TV_UA_RE.test(ua)) return true;

  // Some Android/Samsung TV browsers mask UA as generic Android/Linux without touch screen
  try {
    const isCoarseNoTouch =
      navigator.maxTouchPoints === 0 &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches &&
      window.innerWidth >= 850;
    return Boolean(isCoarseNoTouch);
  } catch {
    return false;
  }
}

export function isTvBrowser() {
  const pref = readStoredTvPref();
  if (pref === 'on') return true;
  if (pref === 'off') return false;
  return isDetectedTvDevice();
}

export function setTvModePreference(enabled) {
  try {
    window.localStorage.setItem(TV_MODE_KEY, enabled ? 'on' : 'off');
  } catch {
    // Ignore
  }
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('is-tv', Boolean(enabled));
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('narmax:tv-mode-changed'));
  }
}

export function useTvMode() {
  const [tvMode, setTvMode] = useState(() => isTvBrowser());

  useEffect(() => {
    const sync = () => {
      const next = isTvBrowser();
      setTvMode(next);
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('is-tv', next);
      }
    };
    sync();
    window.addEventListener('narmax:tv-mode-changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('narmax:tv-mode-changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return tvMode;
}

export function initTvMode() {
  if (typeof document === 'undefined') return false;
  const tv = isTvBrowser();
  document.documentElement.classList.toggle('is-tv', tv);

  // Register Samsung Tizen hardware remote keys if running in a Tizen web app/widget
  try {
    const tvInput = window.tizen?.tvinputdevice;
    if (tvInput && typeof tvInput.registerKey === 'function') {
      const keys = ['MediaPlay', 'MediaPause', 'MediaPlayPause', 'MediaRewind', 'MediaFastForward'];
      for (let i = 0; i < keys.length; i += 1) {
        try {
          tvInput.registerKey(keys[i]);
        } catch {
          // Ignore unsupported key names
        }
      }
    }
  } catch {
    // Ignore outside Tizen
  }

  return tv;
}
