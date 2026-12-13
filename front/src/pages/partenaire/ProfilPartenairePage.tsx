import { useEffect, useRef, useState } from 'react';
import { requetePartenaire } from '../../features/annonces/annonces.api';
import { dateDemande, EnteteDemandes, erreurDemande } from '../../features/reservations/InterfaceDemandes';
import { workspacePreview } from '../../features/workspace/demoConfig';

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

function Information({ label, valeur }: { label: string; valeur?: string | null }) {
  return <div><dt>{label}</dt><dd>{valeur?.trim() || 'Non renseigné'}</dd></div>;
}

function InformationsProfil({ profil }: { profil: Profil }) {
  const statut = profil.statut_compte === 'actif' ? 'Actif' : profil.statut_compte;
  const dateInscription = profil.date_inscription && dateDemande(profil.date_inscription);

  return (
    <>
      <div className="ws-grid">
        <section className="ws-panel" aria-labelledby="profil-identite">
          <header className="ws-panel-heading">
            <h2 id="profil-identite">Identité</h2>
            {profil.photo_url && (
              <img src={profil.photo_url} alt="Photo du profil" width={56} height={56}
                style={{ objectFit: 'cover', borderRadius: 12 }} />
            )}
          </header>
          <dl className="ws-facts">
            <Information label="Surnom ou nom de l’atelier" valeur={profil.surnom} />
            <Information label="Prénom" valeur={profil.prenom} />
            <Information label="Nom" valeur={profil.nom} />
          </dl>
        </section>
        <section className="ws-panel" aria-labelledby="profil-coordonnees">
          <header className="ws-panel-heading"><h2 id="profil-coordonnees">Coordonnées</h2></header>
          <dl className="ws-facts">
            <Information label="Adresse e-mail" valeur={profil.email} />
            <Information label="Téléphone" valeur={profil.telephone} />
            <Information label="Ville" valeur={profil.ville} />
            {profil.adresse && <Information label="Adresse" valeur={profil.adresse} />}
          </dl>
        </section>
      </div>

      {(statut || dateInscription) && (
        <section className="ws-panel" aria-labelledby="profil-compte">
          <header className="ws-panel-heading"><h2 id="profil-compte">Informations du compte</h2></header>
          <dl className="ws-facts">
            {statut && <Information label="Statut du compte" valeur={statut} />}
            {dateInscription && <Information label="Date d’inscription" valeur={dateInscription} />}
          </dl>
        </section>
      )}

      <section className="ws-panel" aria-labelledby="profil-avis">
        <header className="ws-panel-heading">
          <h2 id="profil-avis">Avis publiés ({profil.nombre_avis})</h2>
          {profil.note_moyenne != null && <strong>{formatNote.format(profil.note_moyenne)} / 5</strong>}
        </header>
        {profil.avis_publies.length > 0 ? (
          <ul className="demandes-avis">
            {profil.avis_publies.map((avis, index) => (
              <li key={index}>
                <strong>{avis.client_surnom} · {formatNote.format(avis.note)} / 5</strong>
                {avis.date_publication && <p className="ws-muted">{dateDemande(avis.date_publication)}</p>}
                {avis.commentaire && <p>{avis.commentaire}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="ws-empty">Aucun avis publié.</p>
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
    <div className="ws-page">
      <EnteteDemandes titre="Profil" />

      {profil ? <InformationsProfil profil={profil} /> : sessionVerifiee === undefined ? (
        <p role="status">Chargement…</p>
      ) : (
        <section className="ws-panel">
          <header className="ws-panel-heading"><h2>Vérification du compte</h2></header>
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
