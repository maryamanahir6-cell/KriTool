const cache = new Map();

export function once(key, fn, ttl = 30000) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < ttl) return hit.p;

  let promise;
  try {
    promise = Promise.resolve(fn());
  } catch (error) {
    promise = Promise.reject(error);
  }

  const p = promise.catch((error) => {
    if (cache.get(key)?.p === p) cache.delete(key);
    throw error;
  });
  cache.set(key, { p, t: Date.now() });
  return p;
}

export function clearOnce(key) {
  if (key === undefined) {
    cache.clear();
    return;
  }

  cache.delete(key);
}
