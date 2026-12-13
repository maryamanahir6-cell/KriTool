import type {
  DossierReclamable, NouvelleReclamation, Reclamation, StatutReclamation,
} from './reclamations.types';
import { getSessionToken } from '../auth/sessionToken';

const apiBase = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

async function requete(path: string, init: RequestInit = {}): Promise<Response> {
  const token = getSessionToken();
  if (!token) throw new Error('Connecte-toi pour gérer tes réclamations.');

  let response: Response;
  try {
    response = await fetch(`${apiBase}${path}`, {
      ...init,
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, ...init.headers },
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') throw cause;
    throw new Error('Impossible de joindre le serveur. Vérifie ta connexion puis réessaie.');
  }

  if (!response.ok) {
    if (response.status >= 500) {
      throw new Error('Le serveur rencontre un problème. Réessaie plus tard.');
    }
    const body = await response.json().catch(() => null) as
      { errors?: Record<string, string[]>; message?: string } | null;
    if (response.status === 401) throw new Error('Ta session a expiré. Reconnecte-toi.');
    const erreurs = body?.errors ? Object.values(body.errors).flat() : [];
    throw Object.assign(
      new Error(erreurs.join(' ') || body?.message || `La requête a échoué (HTTP ${response.status}).`),
      { status: response.status },
    );
  }
  return response;
}

const json = async <T>(response: Response): Promise<T> => {
  const data: unknown = await response.json().catch(() => null);
  if (data === null) throw new Error('Le serveur a renvoyé une réponse invalide.');
  return data as T;
};

export async function listerReclamations(statut: StatutReclamation | '', signal?: AbortSignal) {
  const filtre = statut ? `?statut=${statut}` : '';
  const data = await json<Reclamation[]>(await requete(`/reclamations${filtre}`, { signal }));
  if (!Array.isArray(data)) throw new Error('La liste des réclamations reçue est invalide.');
  return data;
}

export async function listerDossiersReclamables(signal?: AbortSignal) {
  const data = await json<DossierReclamable[]>(await requete('/reclamations/reservations', { signal }));
  if (!Array.isArray(data)) throw new Error('La liste des réservations reçue est invalide.');
  return data;
}

export async function deposerReclamation(valeurs: NouvelleReclamation) {
  const formulaire = new FormData();
  formulaire.set('reservation_id', String(valeurs.reservation_id));
  formulaire.set('type', valeurs.type);
  formulaire.set('sujet', valeurs.sujet.trim());
  formulaire.set('description', valeurs.description.trim());
  if (valeurs.piece_jointe) formulaire.set('piece_jointe', valeurs.piece_jointe);

  return json<{ message: string; reclamation: Reclamation }>(
    await requete('/reclamations', { method: 'POST', body: formulaire }),
  );
}

/** La pièce jointe est privée : on la récupère avec le jeton puis on la télécharge. */
export async function telechargerPieceJointe(reclamation: Reclamation) {
  const response = await requete(`/reclamations/${reclamation.id}/piece-jointe`);
  const blob = await response.blob();
  const extension = blob.type === 'application/pdf' ? 'pdf' : blob.type === 'image/png' ? 'png' : 'jpg';
  const url = URL.createObjectURL(blob);
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = `${reclamation.reference}-preuve.${extension}`;
  document.body.append(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
