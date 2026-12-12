
const apiBase = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

export type Evaluation = {
  type: 'client_vers_partenaire' | 'partenaire_vers_client';
  objet: string;
};

export async function chargerEvaluation(token: string): Promise<Evaluation> {
  const response = await fetch(`${apiBase}/evaluations/${token}`);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Impossible de charger le formulaire.');
  }

  return data.evaluation;
}

export async function envoyerEvaluation(
  token: string,
  valeurs: {
    note_objet?: number;
    note_personne: number;
    commentaire: string;
    commentaire_objet?: string;
    commentaire_personne?: string;
  },
) {
  const response = await fetch(`${apiBase}/evaluations/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(valeurs),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Impossible d’envoyer votre évaluation.');
  }

  return data;
}
