const TV_UA_RE =
  /Tizen|SMART-TV|SmartTV|Web0S|webOS|NetCast|Android.*TV|GoogleTV|BRAVIA|SHIELD|MIBOX|AFT[A-Z]|TV Bro|Odin|Hisense|VIDAA|Vizio|CrKey|Xbox|PlayStation|HbbTV/i;

let cachedIsTv = null;

export function isTvBrowser() {
  if (cachedIsTv !== null) return cachedIsTv;
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }

  const ua = navigator.userAgent || '';
  if (TV_UA_RE.test(ua)) {
    cachedIsTv = true;
    return true;
  }

  // Some Android TV browsers mask UA as generic Android/Linux without touch screen
  const isCoarseNoTouch =
    navigator.maxTouchPoints === 0 &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches &&
    window.innerWidth >= 850;

  cachedIsTv = Boolean(isCoarseNoTouch);
  return cachedIsTv;
}

export function initTvMode() {
  if (typeof document === 'undefined') return false;
  const tv = isTvBrowser();
  if (tv) {
    document.documentElement.classList.add('is-tv');
  }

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
