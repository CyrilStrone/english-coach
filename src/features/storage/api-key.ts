const SESSION_KEY = 'english-coach:api-key:session';
const LOCAL_KEY = 'english-coach:api-key:local';

export function readApiKey() {
  if (typeof window === 'undefined') return '';
  return window.sessionStorage.getItem(SESSION_KEY) ?? window.localStorage.getItem(LOCAL_KEY) ?? '';
}

export function saveApiKey(value: string, remember: boolean) {
  const trimmed = value.trim();

  if (!trimmed) {
    clearApiKey();
    return;
  }

  if (remember) {
    window.localStorage.setItem(LOCAL_KEY, trimmed);
    window.sessionStorage.removeItem(SESSION_KEY);
  } else {
    window.sessionStorage.setItem(SESSION_KEY, trimmed);
    window.localStorage.removeItem(LOCAL_KEY);
  }
}

export function clearApiKey() {
  window.sessionStorage.removeItem(SESSION_KEY);
  window.localStorage.removeItem(LOCAL_KEY);
}

export function hasApiKey() {
  return readApiKey().length > 0;
}
