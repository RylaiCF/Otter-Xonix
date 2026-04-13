const DEBUG_QUERY_PARAM = 'otter-debug';
const ENABLED_DEBUG_VALUES = new Set(['1', 'true', 'yes']);

export const DEBUG_WINDOW_KEYS = {
  gameScene: '__otterXonixDebug',
  menuState: '__otterXonixMenuState',
};

export function isDebugSurfaceEnabled() {
  if (Boolean(import.meta.env?.DEV)) {
    return true;
  }

  if (typeof window === 'undefined' || !window.location) {
    return false;
  }

  const debugValue = new URLSearchParams(window.location.search).get(DEBUG_QUERY_PARAM);

  if (!debugValue) {
    return false;
  }

  return ENABLED_DEBUG_VALUES.has(debugValue.toLowerCase());
}

export function setDebugWindowValue(key, value) {
  if (!isDebugSurfaceEnabled() || typeof window === 'undefined') {
    clearDebugWindowValue(key);
    return false;
  }

  window[key] = value;
  return true;
}

export function clearDebugWindowValue(key) {
  if (typeof window === 'undefined') {
    return false;
  }

  return Reflect.deleteProperty(window, key);
}
