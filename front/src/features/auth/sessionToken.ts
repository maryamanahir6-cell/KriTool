const key = 'token';
const sessionChangeEvent = 'kritool:session-change';

export function subscribeToSessionToken(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) onChange();
  };
  window.addEventListener(sessionChangeEvent, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(sessionChangeEvent, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

export function getSessionToken(): string | null {
  return sessionStorage.getItem(key) ?? localStorage.getItem(key);
}

export function saveSessionToken(token: string, remember = false): void {
  const destination = remember ? localStorage : sessionStorage;
  const previous = remember ? sessionStorage : localStorage;
  destination.setItem(key, token);
  previous.removeItem(key);
  window.dispatchEvent(new Event(sessionChangeEvent));
}

export function clearSessionToken(token: string | null): void {
  if (token === null) return;
  const previousToken = getSessionToken();
  for (const storage of [sessionStorage, localStorage]) {
    if (storage.getItem(key) === token) storage.removeItem(key);
  }
  if (getSessionToken() !== previousToken) {
    window.dispatchEvent(new Event(sessionChangeEvent));
  }
}
