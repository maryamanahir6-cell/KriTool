import { requetePartenaire, type ModificationAnnonce } from '../../features/annonces/annonces.api';

export type PhotoServeur = { id: number | string; url: string };
export type Photo = { cle: string; photo: PhotoServeur } | { cle: string; fichier: File };

export function lireGalerie(value: unknown): PhotoServeur[] | null {
  if (!Array.isArray(value)) return null;
  const ids = new Set<number | string>();
  const resultat: PhotoServeur[] = [];
  const origine = new URL(import.meta.env.VITE_API_BASE_URL || '/api', window.location.origin);
  for (const item of value) {
    const chemin = typeof item === 'string' ? item : item?.url;
    const id = typeof item === 'string' ? item : item?.id;
    if (typeof chemin !== 'string' || !chemin.trim() || ids.has(id)) return null;
    if (typeof item !== 'string' && (!Number.isSafeInteger(id) || id < 1)) return null;
    let url: URL;
    try { url = new URL(chemin, origine.origin); } catch { return null; }
    if (!['https:', 'http:'].includes(url.protocol)) return null;
    ids.add(id);
    resultat.push({ id, url: url.href });
  }
  return resultat;
}

export async function enregistrerGalerie(id: number, champs: ModificationAnnonce, photos: Photo[], initiales: PhotoServeur[]) {
  const body = new FormData();
  body.set('_method', 'PATCH');
  for (const [cle, valeur] of Object.entries(champs)) body.set(cle, String(valeur ?? ''));
  const gardees = photos.flatMap(p => 'photo' in p ? [p.photo.id] : []);
  for (const p of initiales) {
    if (!gardees.includes(p.id)) {
      const champ = typeof p.id === 'number' ? 'photos_a_supprimer[]' : 'chemins_photos_a_supprimer[]';
      body.append(champ, String(p.id));
    }
  }
  for (const p of photos) if ('fichier' in p) body.append('photos[]', p.fichier);
  const res = await requetePartenaire<{ data?: { annonce_id: number; photos?: unknown } }>(
    `/partenaire/annonces/${id}`, { method: 'POST', body });
  const retour = lireGalerie(res?.data?.photos);
  const ids = new Set(retour?.map(p => p.id));
  if (res?.data?.annonce_id !== id || retour?.length !== photos.length ||
    initiales.some(p => ids.has(p.id) !== gardees.includes(p.id))) {
    throw new Error('Galerie non confirmée');
  }
}
