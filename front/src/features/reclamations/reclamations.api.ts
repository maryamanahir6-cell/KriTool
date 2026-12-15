import type {
  CompteursReclamationsAdmin, DecisionReclamation, DossierReclamable,
  NouvelleReclamation, PageReclamationsAdmin, Reclamation, ReclamationAdmin,
  StatutReclamation,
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

type EspaceReclamation = 'client' | 'partenaire';

export async function consulterReclamation(id: string, signal?: AbortSignal, espace?: EspaceReclamation) {
  const filtre = espace ? '?espace=' + espace : '';
  return json<Reclamation>(await requete('/reclamations/' + encodeURIComponent(id) + filtre, { signal }));
}

export async function listerReclamations(statut: StatutReclamation | '', signal?: AbortSignal, espace?: EspaceReclamation) {
  const filtres = new URLSearchParams();
  if (statut) filtres.set('statut', statut);
  if (espace) filtres.set('espace', espace);
  const data = await json<Reclamation[]>(await requete('/reclamations?' + filtres, { signal }));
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

export async function listerReclamationsAdmin(
  filtres: {
    page: number;
    statut: '' | StatutReclamation;
    decision: '' | DecisionReclamation;
    q: string;
  },
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({
    page: String(filtres.page),
    per_page: '20',
  });
  if (filtres.statut) params.set('statut', filtres.statut);
  if (filtres.decision) params.set('decision', filtres.decision);
  if (filtres.q.trim()) params.set('q', filtres.q.trim());

  const data = await json<PageReclamationsAdmin>(
    await requete(`/admin/reclamations?${params}`, { signal }),
  );
  if (!Array.isArray(data.data) || !Number.isInteger(data.current_page)
    || !Number.isInteger(data.last_page) || !Number.isInteger(data.total)) {
    throw new Error('La page des réclamations reçue est invalide.');
  }
  return data;
}

export async function listerComptesAvecReclamations(signal?: AbortSignal) {
  const data = await json<CompteursReclamationsAdmin>(
    await requete('/admin/reclamations/comptes', { signal }),
  );
  if (!data || !Array.isArray(data.comptes) || !Number.isInteger(data.seuil_suspension)) {
    throw new Error('Les compteurs de réclamations reçus sont invalides.');
  }
  return data;
}

export async function deciderReclamation(id: number, decision: DecisionReclamation) {
  return json<{ message: string; decision: DecisionReclamation; statut_compte: string }>(
    await requete(`/admin/reclamations/${id}/decision`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision }),
    }),
  );
}

export async function reactiverCompteAvecReclamations(id: number) {
  return json<{ message: string; statut_compte: 'actif' }>(
    await requete(`/admin/comptes/${id}/reactiver`, { method: 'PATCH' }),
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
