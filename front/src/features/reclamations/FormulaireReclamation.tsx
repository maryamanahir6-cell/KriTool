import { useRef, useState, type FormEvent } from 'react';
import { deposerReclamation } from './reclamations.api';
import {
  LIMITES_RECLAMATION, typesReclamation,
  type DossierReclamable, type Reclamation, type TypeReclamation,
} from './reclamations.types';
import { dateDemande } from '../reservations/InterfaceDemandes';

type Props = {
  dossiers: DossierReclamable[];
  dossierInitial?: string | null;
  onDeposee: (reclamation: Reclamation, message: string) => void;
};

/** Contrôle côté navigateur de la pièce jointe (le serveur revérifie tout). */
export function erreurPieceJointe(fichier: File | undefined): string {
  if (!fichier) return '';
  if (!(LIMITES_RECLAMATION.pieceJointeTypes as readonly string[]).includes(fichier.type)) {
    return 'La pièce jointe doit être au format JPG, PNG ou PDF.';
  }
  if (fichier.size > LIMITES_RECLAMATION.pieceJointeOctets) return 'La pièce jointe doit faire 5 Mo maximum.';
  return '';
}

export default function FormulaireReclamation({ dossiers, dossierInitial, onDeposee }: Props) {
  const formulaire = useRef<HTMLFormElement>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');
  const [caracteres, setCaracteres] = useState(0);
  const dossierParDefaut = dossiers.some(item => String(item.id) === dossierInitial)
    ? dossierInitial! : String(dossiers[0]?.id ?? '');

  async function envoyer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (envoi) return;
    const donnees = new FormData(event.currentTarget);
    const fichier = donnees.get('piece_jointe');
    const piece = fichier instanceof File && fichier.size > 0 ? fichier : undefined;

    const problemePiece = erreurPieceJointe(piece);
    if (problemePiece) { setErreur(problemePiece); return; }

    setEnvoi(true);
    setErreur('');
    try {
      const resultat = await deposerReclamation({
        reservation_id: Number(donnees.get('reservation_id')),
        type: donnees.get('type') as TypeReclamation,
        sujet: String(donnees.get('sujet') ?? ''),
        description: String(donnees.get('description') ?? ''),
        piece_jointe: piece,
      });
      formulaire.current?.reset();
      setCaracteres(0);
      onDeposee(resultat.reclamation, resultat.message);
    } catch (cause) {
      setErreur(cause instanceof Error ? cause.message : 'Envoi impossible. Réessaie.');
    } finally {
      setEnvoi(false);
    }
  }

  return <form ref={formulaire} className="ws-form" onSubmit={envoyer} noValidate>
    <label>Dossier
      <select name="reservation_id" defaultValue={dossierParDefaut} required>
        {dossiers.map(item => <option key={item.id} value={item.id}>
          {item.reference} · {item.objet_nom} · {dateDemande(item.date_debut)}
        </option>)}
      </select>
    </label>
    <label>Type de réclamation
      <select name="type" defaultValue="" required>
        <option value="" disabled>Choisir un type</option>
        {Object.entries(typesReclamation).map(([valeur, libelle]) =>
          <option key={valeur} value={valeur}>{libelle}</option>)}
      </select>
    </label>
    <label>Sujet
      <input name="sujet" required minLength={3} maxLength={LIMITES_RECLAMATION.sujetMax} autoComplete="off" />
    </label>
    <label>Description détaillée
      <textarea name="description" required rows={5} minLength={LIMITES_RECLAMATION.descriptionMin}
        maxLength={LIMITES_RECLAMATION.descriptionMax} onChange={event => setCaracteres(event.target.value.length)} />
      <span className="reclamation-compte" aria-live="off">
        {caracteres}/{LIMITES_RECLAMATION.descriptionMax} · {LIMITES_RECLAMATION.descriptionMin} minimum
      </span>
    </label>
    <label>Pièce jointe (preuve, facultative)
      <input name="piece_jointe" type="file" accept="image/jpeg,image/png,application/pdf" />
      <span className="reclamation-aide">JPG, PNG ou PDF · 5 Mo maximum · visible uniquement par l’administrateur.</span>
    </label>
    {erreur && <p className="ws-error" role="alert">{erreur}</p>}
    <button className="ws-btn ws-btn--primary" type="submit" disabled={envoi}>
      {envoi ? 'Envoi…' : 'Envoyer la réclamation'}
    </button>
  </form>;
}
