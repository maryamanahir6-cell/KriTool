
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  chargerEvaluation,
  envoyerEvaluation,
  type Evaluation,
} from '../../features/evaluations/evaluations.api';
import './EvaluationPage.css';

export default function EvaluationPage() {
  const { token = '' } = useParams();

  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [noteObjet, setNoteObjet] = useState(5);
  const [notePersonne, setNotePersonne] = useState(5);
  const [commentaireObjet, setCommentaireObjet] = useState('');
  const [commentairePersonne, setCommentairePersonne] = useState('');
  const [message, setMessage] = useState('');
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(true);
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    chargerEvaluation(token)
      .then(setEvaluation)
      .catch((e: Error) => setErreur(e.message))
      .finally(() => setChargement(false));
  }, [token]);

  async function soumettre(e: React.FormEvent) {
    e.preventDefault();
    setErreur('');
    setEnvoi(true);

    try {
      await envoyerEvaluation(token, {
        note_personne: notePersonne,
        ...(evaluation?.type === 'client_vers_partenaire'
          ? {
              note_objet: noteObjet,
              commentaire_objet: commentaireObjet,
              commentaire_personne: commentairePersonne,
            }
          : {}),
        commentaire: evaluation?.type === 'client_vers_partenaire'
          ? commentairePersonne
          : commentairePersonne,
        commentaire_personne: commentairePersonne,
      });

      setMessage('Merci ! Votre évaluation a été enregistrée.');
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Une erreur est survenue.');
    } finally {
      setEnvoi(false);
    }
  }

  if (chargement) return <main className="kt-section kt-container"><p>Chargement...</p></main>;

  if (message) {
    return <main className="kt-section kt-container"><h1>Merci !</h1><p>{message}</p></main>;
  }

  if (!evaluation) {
    return <main className="kt-section kt-container"><h1>Évaluation impossible</h1><p>{erreur}</p></main>;
  }

  return (
    <main className="kt-section kt-container evaluation-page">
      <section className="evaluation-card">
        <header className="evaluation-header">
          <p className="evaluation-eyebrow">Votre avis compte</p>
          <h1>Évaluer votre location</h1>
          <p className="evaluation-objet">Objet : <strong>{evaluation.objet}</strong></p>
        </header>

        <form className="evaluation-form" onSubmit={soumettre}>
          {evaluation.type === 'client_vers_partenaire' && (
            <div className="evaluation-section">
              <fieldset className="evaluation-rating">
                <legend>État de l'objet</legend>
                <div className="evaluation-stars" role="radiogroup" aria-label="État de l'objet sur 5">
                  {[1, 2, 3, 4, 5].map(n => (
                    <label key={n}>
                      <input
                        type="radio"
                        name="note-objet"
                        value={n}
                        checked={noteObjet === n}
                        onChange={() => setNoteObjet(n)}
                      />
                      <span className={n <= noteObjet ? 'selected' : ''} aria-label={`${n} sur 5`}>★</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="evaluation-comment">
                Commentaire sur l'objet
                <textarea
                  value={commentaireObjet}
                  onChange={e => setCommentaireObjet(e.target.value)}
                  maxLength={1000}
                  required
                  rows={3}
                  placeholder="Comment est l'objet utilisé..."
                />
                <small>{commentaireObjet.length} / 1000</small>
              </label>
            </div>
          )}

          <div className="evaluation-section">
            <fieldset className="evaluation-rating">
              <legend>
                {evaluation.type === 'client_vers_partenaire'
                  ? 'Sympathie du partenaire'
                  : 'Sympathie du client'}
              </legend>
              <div className="evaluation-stars" role="radiogroup" aria-label="Sympathie sur 5">
                {[1, 2, 3, 4, 5].map(n => (
                  <label key={n}>
                    <input
                      type="radio"
                      name="note-personne"
                      value={n}
                      checked={notePersonne === n}
                      onChange={() => setNotePersonne(n)}
                    />
                    <span className={n <= notePersonne ? 'selected' : ''} aria-label={`${n} sur 5`}>★</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="evaluation-comment">
              {evaluation.type === 'client_vers_partenaire'
                ? 'Commentaire sur le partenaire'
                : 'Commentaire sur le client'}
              <textarea
                value={commentairePersonne}
                onChange={e => setCommentairePersonne(e.target.value)}
                maxLength={1000}
                required
                rows={3}
                placeholder="Partagez votre expérience..."
              />
              <small>{commentairePersonne.length} / 1000</small>
            </label>
          </div>

          {erreur && <p className="evaluation-error" role="alert">{erreur}</p>}

          <button className="kt-button kt-button-orange evaluation-submit" type="submit" disabled={envoi}>
            {envoi ? 'Envoi...' : 'Envoyer mon évaluation'}
          </button>
        </form>
      </section>
    </main>
  );
}
