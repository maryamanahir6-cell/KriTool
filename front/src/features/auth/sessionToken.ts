const key = 'token';

export function getSessionToken(): string | null {
  return sessionStorage.getItem(key) ?? localStorage.getItem(key);
}

export function saveSessionToken(token: string, remember = false): void {
  const destination = remember ? localStorage : sessionStorage;
  const previous = remember ? sessionStorage : localStorage;
  destination.setItem(key, token);
  previous.removeItem(key);
}

export function clearSessionToken(token: string | null): void {
  for (const storage of [sessionStorage, localStorage]) {
    if (token !== null && storage.getItem(key) === token) storage.removeItem(key);
  }
}
