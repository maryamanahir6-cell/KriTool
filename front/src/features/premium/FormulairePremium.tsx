import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, CheckCircle2, Sparkles, X } from 'lucide-react';
import './FormulairePremium.css';

const forfaits = [
  { semaines: 1, prix: 49 },
  { semaines: 2, prix: 89 },
  { semaines: 4, prix: 149 },
] as const;

type Forfait = (typeof forfaits)[number];
type Demande = { semaines: Forfait['semaines']; prix: number };

type Props = {
  nomAnnonce: string;
  demande?: Demande;
  onConfirm: (forfait: Forfait) => void;
  onClose: () => void;
};

const argent = new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD' });
const duree = (semaines: number) => `${semaines} semaine${semaines === 1 ? '' : 's'}`;

export default function FormulairePremium({ nomAnnonce, demande, onConfirm, onClose }: Props) {
  const dialogue = useRef<HTMLDialogElement>(null);
  const titreRecap = useRef<HTMLHeadingElement>(null);
  const [forfait, setForfait] = useState<Forfait>(forfaits[0]);
  const [recap, setRecap] = useState(false);

  useEffect(() => {
    const element = dialogue.current;
    if (element && !element.open) element.showModal();
  }, []);

  useEffect(() => {
    if (recap || demande) titreRecap.current?.focus();
  }, [recap, demande]);

  function fermer() {
    dialogue.current?.close();
  }

  return (
    <dialog ref={dialogue} className="premium-dialog" aria-labelledby="premium-title" onClose={onClose}>
      <header className="premium-header">
        <span className="premium-icon"><Sparkles size={22} aria-hidden="true" /></span>
        <div>
          <h2 id="premium-title">Premium</h2>
          <p>{nomAnnonce}</p>
        </div>
        <button type="button" className="premium-close" onClick={fermer} aria-label="Fermer">
          <X size={21} aria-hidden="true" />
        </button>
      </header>
      {demande ? (
        <div className="premium-body">
          <h3 ref={titreRecap} tabIndex={-1}><CheckCircle2 size={20} aria-hidden="true" /> Demande de démonstration enregistrée</h3>
          <p>{duree(demande.semaines)} · {argent.format(demande.prix)}</p>
          <p className="premium-note">Simulation locale. Aucun paiement n’est effectué.</p>
          <div className="premium-actions"><button className="ws-btn" type="button" onClick={fermer}>Retour à mes annonces</button></div>
        </div>
      ) : recap ? (
        <div className="premium-body">
          <h3 ref={titreRecap} tabIndex={-1}>Vérifier le forfait</h3>
          <dl className="premium-recap">
            <div><dt>Durée</dt><dd>{duree(forfait.semaines)}</dd></div>
            <div><dt>Prix total</dt><dd>{argent.format(forfait.prix)}</dd></div>
          </dl>
          <p className="premium-note">Simulation locale. Aucun paiement n’est effectué.</p>
          <div className="premium-actions">
            <button className="ws-btn" type="button" onClick={() => setRecap(false)}><ArrowLeft size={16} aria-hidden="true" /> Modifier</button>
            <button className="ws-btn ws-btn--primary" type="button" onClick={() => onConfirm(forfait)}>Simuler la demande</button>
          </div>
        </div>
      ) : (
        <form className="premium-body" onSubmit={event => { event.preventDefault(); setRecap(true); }}>
          <fieldset className="premium-plans">
            <legend>Choisir la durée</legend>
            <div className="premium-plan-grid">
              {forfaits.map(option => (
                <label className="premium-plan" key={option.semaines}>
                  <input type="radio" name="premium-duree" value={option.semaines}
                    checked={forfait.semaines === option.semaines} onChange={() => setForfait(option)} />
                  <span className="premium-plan-label">{duree(option.semaines)}</span>
                  <strong>{argent.format(option.prix)}</strong>
                  <span className="premium-plan-check" aria-hidden="true"><Check size={15} /></span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="premium-actions">
            <button className="ws-btn" type="button" onClick={fermer}>Annuler</button>
            <button className="ws-btn ws-btn--primary" type="submit">Continuer</button>
          </div>
        </form>
      )}
    </dialog>
  );
}
