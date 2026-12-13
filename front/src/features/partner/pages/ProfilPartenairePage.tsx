import { useEffect, useRef, useState } from 'react';
import {
  BadgeCheck,
  CalendarDays,
  Handshake,
  Home,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Star,
  UserRound,
} from 'lucide-react';
import { requetePartenaire } from '../../features/annonces/annonces.api';
import { dateDemande, erreurDemande } from '../../features/reservations/InterfaceDemandes';
import { workspacePreview } from '../../features/workspace/demoConfig';
import './ProfilPartenairePage.css';

type AvisPublie = {
  client_surnom: string;
  note: number;
  commentaire?: string | null;
  date_publication: string | null;
};

type Profil = {
  surnom: string | null;
  prenom: string | null;
  nom: string | null;
  email: string;
  telephone?: string | null;
  ville?: string | null;
  adresse?: string | null;
  photo_url?: string | null;
  statut_compte?: string | null;
  date_inscription?: string | null;
  note_moyenne: number | null;
  nombre_avis: number;
  avis_publies: AvisPublie[];
};

type ReponseProfilPartenaire = {
  profil: Omit<Profil, 'note_moyenne' | 'nombre_avis' | 'avis_publies' | 'photo_url'>;
  evaluation: {
    note_moyenne: number;
    nombre_avis: number;
    avis: AvisPublie[];
  };
};

const api = '/partenaire/profil';

const profilDemo: Profil = {
  surnom: 'Atelier du Nord',
  prenom: 'Amine',
  nom: 'Exemple',
  email: 'atelier@example.test',
  ville: 'Tétouan',
  statut_compte: 'Actif',
  date_inscription: '2026-11-20',
  note_moyenne: 4.5,
  nombre_avis: 2,
  avis_publies: [
    { client_surnom: 'Salma E.', note: 5, commentaire: 'Matériel en très bon état.', date_publication: '2026-12-07' },
    { client_surnom: 'Yassine K.', note: 4, commentaire: 'Retrait simple et rapide.', date_publication: '2026-12-05' },
  ],
};

const formatNote = new Intl.NumberFormat('fr-MA', { maximumFractionDigits: 2 });

function Etoiles({ note }: { note: number }) {
  const plein = Math.max(0, Math.min(5, Math.round(note)));
  return (
    <span className="partner-profil-stars" aria-label={`Note ${formatNote.format(note)} sur 5`}>
      {Array.from({ length: 5 }, (_, idx) => (
        <Star
          key={idx}
          size={15}
          fill={idx < plein ? 'currentColor' : 'none'}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

function InformationsProfil({ profil }: { profil: Profil }) {
  const statutActif = !profil.statut_compte || profil.statut_compte.toLowerCase() === 'actif';
  const statut = statutActif ? 'Actif' : profil.statut_compte;
  const dateInscription = profil.date_inscription
    ? dateDemande(profil.date_inscription.replace(' ', 'T'))
    : 'Non renseignée';

  return (
    <>
      <div className="partner-profil-grid">
        <section className="partner-profil-card" aria-labelledby="profil-identite">
          <header className="partner-profil-card__header">
            <span className="partner-profil-card__icon" aria-hidden="true">
              <UserRound size={18} />
            </span>
            <h2 id="profil-identite">Identité</h2>
            <span className="partner-profil-role-pill">Partenaire</span>
            {profil.photo_url && (
              <img src={profil.photo_url} alt="Photo du profil" className="partner-profil-avatar-img" />
            )}
          </header>
          <dl className="partner-profil-facts">
            <div>
              <dt><BadgeCheck size={15} aria-hidden="true" /> Surnom / Atelier</dt>
              <dd>{profil.surnom?.trim() || 'Non renseigné'}</dd>
            </div>
            <div>
              <dt><UserRound size={15} aria-hidden="true" /> Prénom</dt>
              <dd>{profil.prenom?.trim() || 'Non renseigné'}</dd>
            </div>
            <div>
              <dt><UserRound size={15} aria-hidden="true" /> Nom</dt>
              <dd>{profil.nom?.trim() || 'Non renseigné'}</dd>
            </div>
          </dl>
        </section>

        <section className="partner-profil-card" aria-labelledby="profil-coordonnees">
          <header className="partner-profil-card__header">
            <span className="partner-profil-card__icon" aria-hidden="true">
              <Mail size={18} />
            </span>
            <h2 id="profil-coordonnees">Coordonnées</h2>
          </header>
          <dl className="partner-profil-facts">
            <div>
              <dt><Mail size={15} aria-hidden="true" /> Adresse e-mail</dt>
              <dd>{profil.email || 'Non renseigné'}</dd>
            </div>
            <div>
              <dt><Phone size={15} aria-hidden="true" /> Téléphone</dt>
              <dd>{profil.telephone?.trim() || 'Non renseigné'}</dd>
            </div>
            <div>
              <dt><MapPin size={15} aria-hidden="true" /> Ville</dt>
              <dd>{profil.ville?.trim() || 'Non renseigné'}</dd>
            </div>
            <div>
              <dt><Home size={15} aria-hidden="true" /> Adresse</dt>
              <dd>{profil.adresse?.trim() || 'Non renseigné'}</dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="partner-profil-card partner-profil-account" aria-labelledby="profil-compte">
        <div className="partner-profil-account__body">
          <header className="partner-profil-card__header">
            <span className="partner-profil-card__icon" aria-hidden="true">
              <ShieldCheck size={18} />
            </span>
            <h2 id="profil-compte">Informations du compte</h2>
          </header>
          <div className="partner-profil-account__facts">
            <div className="partner-profil-account__item">
              <CalendarDays size={16} aria-hidden="true" />
              <span>Statut du compte</span>
              <span className={`partner-profil-status${statutActif ? ' is-active' : ''}`}>
                <BadgeCheck size={14} aria-hidden="true" />
                {statut}
              </span>
            </div>
            <div className="partner-profil-account__divider" aria-hidden="true" />
            <div className="partner-profil-account__item">
              <CalendarDays size={16} aria-hidden="true" />
              <div>
                <span className="partner-profil-account__label">Date d’inscription</span>
                <strong>{dateInscription}</strong>
              </div>
            </div>
          </div>
        </div>
        <span className="partner-profil-account__shield" aria-hidden="true">
          <ShieldCheck size={34} strokeWidth={2} />
        </span>
      </section>

      <section className="partner-profil-card" aria-labelledby="profil-avis">
        <header className="partner-profil-card__header partner-profil-card__header--split">
          <div className="partner-profil-card__title-group">
            <span className="partner-profil-card__icon" aria-hidden="true">
              <MessageCircle size={18} />
            </span>
            <h2 id="profil-avis">Avis publiés ({profil.nombre_avis})</h2>
          </div>
          {profil.note_moyenne != null && (
            <div className="partner-profil-hero__rating">
              <Etoiles note={profil.note_moyenne} />
              <strong>{formatNote.format(profil.note_moyenne)} / 5</strong>
            </div>
          )}
        </header>
        {profil.avis_publies.length > 0 ? (
          <ul className="partner-profil-reviews">
            {profil.avis_publies.map((avis, index) => (
              <li key={index} className="partner-profil-review">
                <div className="partner-profil-review__head">
                  <div>
                    <strong>{avis.client_surnom}</strong>
                    {avis.date_publication && (
                      <small>{dateDemande(avis.date_publication.replace(' ', 'T'))}</small>
                    )}
                  </div>
                  <Etoiles note={avis.note} />
                </div>
                {avis.commentaire && <p>{avis.commentaire}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <div className="partner-profil-empty">
            <span className="partner-profil-empty__icon" aria-hidden="true">
              <MessageCircle size={26} />
            </span>
            <p>Aucun avis publié.</p>
          </div>
        )}
      </section>
    </>
  );
}

export default function ProfilPartenairePage() {
  const [profil, setProfil] = useState<Profil | null>(null);
  const [codeEnvoye, setCodeEnvoye] = useState(false);
  const [code, setCode] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState('');
  const [sessionVerifiee, setSessionVerifiee] = useState<boolean>();
  const verrou = useRef(false);

  async function chargerProfilAvecSession() {
    const autorisation = await requetePartenaire<{ profil_token: string }>(
      `${api}/autoriser`,
      { method: 'POST' },
    );

    const reponse = await requetePartenaire<ReponseProfilPartenaire>(api, {
      headers: { 'X-Profil-Token': autorisation.profil_token },
    });

    setProfil({
      ...reponse.profil,
      note_moyenne: reponse.evaluation.nombre_avis > 0
        ? reponse.evaluation.note_moyenne
        : null,
      nombre_avis: reponse.evaluation.nombre_avis,
      avis_publies: reponse.evaluation.avis,
    });
  }

  useEffect(() => {
    if (workspacePreview) {
      setSessionVerifiee(false);
      return;
    }

    let actif = true;
    requetePartenaire<{ verifie: boolean }>(`${api}/verification`)
      .then(async ({ verifie }) => {
        if (!actif) return;
        setSessionVerifiee(verifie);
        if (verifie) await chargerProfilAvecSession();
      })
      .catch(cause => {
        if (actif) setErreur(erreurDemande(cause));
      });

    return () => { actif = false; };
  }, []);

  async function executer(operation: () => Promise<void>) {
    if (verrou.current) return;
    verrou.current = true;
    setEnCours(true);
    setErreur('');
    try {
      await operation();
    } catch (cause) {
      setErreur(erreurDemande(cause));
    } finally {
      verrou.current = false;
      setEnCours(false);
    }
  }

  async function envoyerCode() {
    if (!workspacePreview) {
      await requetePartenaire(`${api}/envoyer-code`, { method: 'POST' });
    }
    setCode('');
    setCodeEnvoye(true);
  }

  async function consulterProfil() {
    if (workspacePreview) {
      if (code !== '123456') throw new Error('Le code de démonstration est 123456.');
      setProfil(profilDemo);
      return;
    }

    const verification = await requetePartenaire<{ profil_token: string }>(
      `${api}/verifier-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      },
    );

    if (!verification?.profil_token?.trim()) {
      throw new Error('La vérification de session est indisponible.');
    }

    setSessionVerifiee(true);
    await chargerProfilAvecSession();
  }

  return (
    <div className="ws-page partner-profil-page">
      <header className="partner-profil-hero">
        <span className="partner-profil-hero__icon" aria-hidden="true">
          <UserRound size={30} strokeWidth={1.8} />
        </span>
        <div className="partner-profil-hero__copy">
          <h1>Profil</h1>
          <p>Consultez vos informations et votre compte partenaire</p>
        </div>
        <div className="partner-profil-hero__badge">
          {profil?.note_moyenne != null ? (
            <div className="partner-profil-hero__rating">
              <Etoiles note={profil.note_moyenne} />
              <strong>{formatNote.format(profil.note_moyenne)} / 5</strong>
            </div>
          ) : (
            <span className="partner-profil-hero__emblem" aria-hidden="true">
              <Handshake size={26} />
            </span>
          )}
        </div>
      </header>

      {profil ? <InformationsProfil profil={profil} /> : sessionVerifiee === undefined ? (
        <p className="ws-muted" role="status">Chargement…</p>
      ) : (
        <section className="partner-profil-card partner-profil-verify">
          <header className="partner-profil-card__header">
            <span className="partner-profil-card__icon" aria-hidden="true">
              <ShieldCheck size={18} />
            </span>
            <h2>Vérification du compte</h2>
          </header>
          <form className="ws-form" aria-busy={enCours} onSubmit={event => {
            event.preventDefault();
            if (codeEnvoye && /^[0-9]{6}$/.test(code)) void executer(consulterProfil);
          }}>
            {codeEnvoye ? (
              <>
                <p role="status">
                  {workspacePreview ? 'Code de démonstration : 123456.' : 'Un code a été envoyé à l’adresse e-mail de votre compte.'}
                </p>
                <label>
                  Code de vérification
                  <input name="code" inputMode="numeric" autoComplete="one-time-code"
                    pattern="[0-9]{6}" maxLength={6} value={code}
                    onChange={event => setCode(event.target.value)} disabled={enCours} required />
                </label>
              </>
            ) : (
              <p>Recevez un code pour consulter votre profil.</p>
            )}
            {erreur && <p className="ws-error" role="alert">{erreur}</p>}
            <div className="ws-actions">
              <button className={codeEnvoye ? 'ws-btn' : 'ws-btn ws-btn--primary'} type="button"
                disabled={enCours} onClick={() => void executer(envoyerCode)}>
                {codeEnvoye ? 'Renvoyer le code' : 'Envoyer un code'}
              </button>
              {codeEnvoye && (
                <button className="ws-btn ws-btn--primary" type="submit"
                  disabled={enCours || !/^[0-9]{6}$/.test(code)}>
                  Vérifier
                </button>
              )}
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
