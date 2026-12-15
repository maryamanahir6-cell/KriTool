import { useRef, useState, type FormEvent } from 'react';
import { Send, ShieldCheck } from 'lucide-react';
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
  const sansDossier = dossiers.length === 0;
  const dossierParDefaut = dossiers.some(item => String(item.id) === dossierInitial)
    ? dossierInitial! : String(dossiers[0]?.id ?? '');

  async function envoyer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (envoi || sansDossier) return;
    const donnees = new FormData(event.currentTarget);
    const fichier = donnees.get('piece_jointe');
    const piece = fichier instanceof File && fichier.size > 0 ? fichier : undefined;

    const problemePiece = erreurPieceJointe(piece);
    if (problemePiece) { setErreur(problemePiece); return; }

    const typeChoisi = donnees.get('type');
    if (typeof typeChoisi !== 'string' || !Object.prototype.hasOwnProperty.call(typesReclamation, typeChoisi)) {
      setErreur('Choisis un type de réclamation.');
      return;
    }
    const type = typeChoisi as TypeReclamation;
    setEnvoi(true);
    setErreur('');
    try {
      const resultat = await deposerReclamation({
        reservation_id: Number(donnees.get('reservation_id')),
        type,
        sujet: typesReclamation[type],
        description: String(donnees.get('description') ?? ''),
        piece_jointe: piece,
      });
      formulaire.current?.reset();
      onDeposee(resultat.reclamation, resultat.message);
    } catch (cause) {
      setErreur(cause instanceof Error ? cause.message : 'Envoi impossible. Réessaie.');
    } finally {
      setEnvoi(false);
    }
  }

  return <form ref={formulaire} className="ws-form" onSubmit={envoyer} noValidate>
    <label>Dossier
      <select name="reservation_id" defaultValue={dossierParDefaut} required disabled={sansDossier}>
        {sansDossier
          ? <option value="">Aucun dossier éligible</option>
          : dossiers.map(item => <option key={item.id} value={item.id}>
            {item.reference} · {item.objet_nom} · {dateDemande(item.date_debut)}
          </option>)}
      </select>
    </label>
    {sansDossier && <p className="reclamation-indisponible" role="status">
      Aucune réservation confirmée, terminée ou annulée sans réclamation n’est disponible pour le moment.
    </p>}
    <label>Type de réclamation
      <select name="type" defaultValue="" required disabled={sansDossier}>
        <option value="" disabled>Choisir un type</option>
        {Object.entries(typesReclamation).map(([valeur, libelle]) =>
          <option key={valeur} value={valeur}>{libelle}</option>)}
      </select>
    </label>
    <label>Description
      <textarea name="description" required rows={3} minLength={LIMITES_RECLAMATION.descriptionMin}
        maxLength={LIMITES_RECLAMATION.descriptionMax} placeholder="Décrivez votre réclamation…" disabled={sansDossier} />
    </label>
    {erreur && <p className="ws-error" role="alert">{erreur}</p>}
    <button className="ws-btn ws-btn--primary" type="submit" disabled={envoi || sansDossier}>
      <Send size={16} aria-hidden="true" />
      <span>{envoi ? 'Envoi…' : 'Envoyer la réclamation'}</span>
    </button>
    <details className="reclamation-options">
      <summary>
        <ShieldCheck size={15} aria-hidden="true" />
        <span>Pièce jointe facultative</span>
      </summary>
      <label>Pièce jointe (preuve, facultative)
        <input name="piece_jointe" type="file" accept="image/jpeg,image/png,application/pdf" disabled={sansDossier} />
        <span className="reclamation-aide">JPG, PNG ou PDF · 5 Mo maximum.</span>
      </label>
    </details>
  </form>;
}
