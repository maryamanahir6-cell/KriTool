const apiBase = import.meta.env.VITE_API_BASE_URL || '/api';
const mediaBase = import.meta.env.VITE_MEDIA_BASE_URL?.trim();

function origineMedia(): string {
  const origineDuSite = window.location.origin;
  try {
    return new URL(mediaBase || apiBase, origineDuSite).origin;
  } catch {
    return origineDuSite;
  }
}

export function resoudreMediaPublic(valeur: unknown): string | undefined {
  if (typeof valeur !== 'string' || !valeur.trim()) return;
  const photo = valeur.trim().replace(/\\/g, '/')
    .replace(/^\/?(?:public|storage)\/(?=https?:\/\/)/i, '');
  if (/^(blob:|data:image\/)/i.test(photo)) return photo;

  const origineDuSite = window.location.origin;
  try {
    if (/^(https?:)?\/\//i.test(photo)) {
      const url = new URL(photo, origineDuSite);
      if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
        || !url.pathname.startsWith('/storage/')) return url.href;
      return new URL(url.pathname + url.search + url.hash, origineMedia()).href;
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(photo)) return;
    if (photo.startsWith('/assets/')) return photo;
    const chemin = photo.replace(/^\/+/, '').replace(/^(?:(?:public|storage)\/)+/, '');
    if (!chemin || chemin.split('/').some(partie => partie === '..' || partie === '.')) return;
    return new URL('/storage/' + chemin, origineMedia()).href;
  } catch {
    return;
  }
}
