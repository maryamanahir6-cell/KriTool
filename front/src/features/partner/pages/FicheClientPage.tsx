import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  EyeOff,
  Megaphone,
  Package,
  Star,
  UserRound,
} from 'lucide-react';
import './FicheClientPage.css';
import { Link, useParams } from 'react-router-dom';
import { consulterFicheClient, demanderCodeFicheClient } from '../../reservations/demandesPartenaire.api';
import CodeEmailCard from '../../auth/components/CodeEmailCard';
import {
  dateDemande,
  EnteteDemandes,
} from '../../reservations/InterfaceDemandes';

function Note({ valeur }: { valeur?: number | string | null }) {
  const note = Number(valeur);
  if (valeur == null || valeur === '' || !Number.isFinite(note) || note < 0 || note > 5)
    return <small className="fiche-client-sans-note">Aucune note</small>;

  return (
    <span className="fiche-client-note">
      <span className="fiche-client-etoiles" aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => (
          <span key={i} className="fiche-client-etoile">
            <Star size={18} />
            <i style={{ width: `${Math.min(1, Math.max(0, note - i)) * 100}%` }}>
              <Star size={18} />
            </i>
          </span>
        ))}
      </span>
      <b>{note.toLocaleString('fr-MA')} / 5</b>
    </span>
  );
}

function PhotoEquipement({ url, nom }: { url?: string | null; nom: string }) {
  const [imageInvalide, setImageInvalide] = useState(false);

  if (!url || imageInvalide) {
    return <span className="fiche-client-photo fiche-client-photo-placeholder"><Package size={32} aria-hidden="true" /></span>;
  }

  return (
    <span className="fiche-client-photo">
      <img src={url} alt={nom} loading="lazy" onError={() => setImageInvalide(true)} />
    </span>
  );
}

export function FicheClientVerifiee({ id, fermer }: { id: string; fermer?: () => void }) {
  const [fiche, setFiche] = useState<Awaited<ReturnType<typeof consulterFicheClient>>>();
  const [erreur, setErreur] = useState('');
  const [verification, setVerification] = useState(false);
  const avisPublies = fiche?.avis ?? [];
  const retour = `/partner/demandes/${id}`;

  useEffect(() => {
    let actif = true;
    consulterFicheClient(id)
      .then(valeur => {
        if (actif) setFiche(valeur);
      })
      .catch(cause => {
        if (!actif) return;
        if ((cause as { code?: string })?.code === 'VERIFICATION_NECESSAIRE') setVerification(true);
        else setErreur(cause instanceof Error ? cause.message : 'Impossible de charger la fiche client.');
      });
    return () => { actif = false; };
  }, [id]);

  return (
    <div className={fermer ? 'dossier-fiche fiche-client-embedded' : 'ws-page fiche-client-page'}>
      {!fermer && !fiche && (
        <EnteteDemandes titre="Fiche client" retour={retour} libelle="Retour à la demande" />
      )}

      {verification && <CodeEmailCard envoyer={() => demanderCodeFicheClient(id)} annuler={fermer}
        verifier={async code => {
          setFiche(await consulterFicheClient(id, code));
          setVerification(false);
        }} />}
      {!fiche && !erreur && !verification && <p role="status">Chargement…</p>}
      {erreur && <p className="ws-error" role="alert">{erreur}</p>}
      {fiche && (
        <>
          <section className="fiche-client-profil" aria-label="Profil du client">
            <header className="fiche-client-identite">
              <span className="fiche-client-avatar">
                <UserRound size={36} aria-hidden="true" />
                <BadgeCheck className="fiche-client-badge" size={23} aria-label="Accès vérifié" />
              </span>
              <div className="fiche-client-nom">
                <small>Fiche client</small>
                <h1>{fiche.surnom}</h1>
              </div>
              {!fermer && (
                <Link className="fiche-client-retour" to={retour}>
                  <ArrowLeft size={17} aria-hidden="true" /> Retour à la demande
                </Link>
              )}
            </header>

            <div className="fiche-client-bilan">
              <span className="fiche-client-bilan-icone"><Star size={28} fill="currentColor" aria-hidden="true" /></span>
              <div className="fiche-client-bilan-note">
                <small>Note moyenne</small>
                <Note valeur={fiche.note_moyenne} />
              </div>
              {fermer
                ? <button type="button" onClick={fermer}><EyeOff size={17} aria-hidden="true" /> Masquer la fiche</button>
                : <Link to={retour}><EyeOff size={17} aria-hidden="true" /> Masquer la fiche</Link>}
            </div>
          </section>

          <section className="fiche-client-section">
            <header className="fiche-client-section-entete">
              <span className="fiche-client-section-icone fiche-client-section-icone-avis">
                <Megaphone size={23} aria-hidden="true" />
              </span>
              <h2>Avis publiés</h2>
              <span className="fiche-client-compte">{fiche.nombre_avis ?? avisPublies.length}</span>
            </header>
            {avisPublies.length ? (
              <ul className="fiche-client-liste">
                {avisPublies.map((avis, index) => (
                  <li className="fiche-client-avis" key={`${avis.date_reponse}-${index}`}>
                    <div className="fiche-client-avis-entete">
                      <Note valeur={avis.note_personne} />
                      {avis.date_reponse && (
                        <small><CalendarDays size={15} aria-hidden="true" /> {dateDemande(avis.date_reponse)}</small>
                      )}
                    </div>
                    {avis.commentaire && <p>{avis.commentaire}</p>}
                  </li>
                ))}
              </ul>
            ) : <p className="fiche-client-vide">Aucun avis publié.</p>}
          </section>

          <section className="fiche-client-section">
            <header className="fiche-client-section-entete">
              <span className="fiche-client-section-icone fiche-client-section-icone-equipements">
                <Package size={24} aria-hidden="true" />
              </span>
              <h2>Équipements déjà loués</h2>
              <span className="fiche-client-compte">{fiche.historique.length}</span>
            </header>
            {fiche.historique.length ? (
              <ul className="fiche-client-liste fiche-client-historique">
                {fiche.historique.map(item => {
                  const nom = item.nom ?? item.objet_nom ?? 'Équipement loué';
                  return (
                    <li key={item.id} className="fiche-client-equipement">
                      <PhotoEquipement url={item.photo_url} nom={nom} />
                      <div className="fiche-client-equipement-infos">
                        <strong>{nom}</strong>
                        {item.date_debut && item.date_fin && (
                          <small><CalendarDays size={15} aria-hidden="true" /> {item.date_debut === item.date_fin
                            ? dateDemande(item.date_debut)
                            : `Du ${dateDemande(item.date_debut)} au ${dateDemande(item.date_fin)}`}</small>
                        )}
                        {item.annonce_id != null
                          ? <Link to={`/equipement/${item.annonce_id}`}>Détails de l’équipement</Link>
                          : item.url_fiche && /^\/(?!\/)[^\\]*$/.test(item.url_fiche)
                            ? <Link to={item.url_fiche}>Détails de l’équipement</Link>
                            : item.informations_dossier && (
                              <details>
                                <summary>Détails de l’équipement</summary>
                                <p>{item.informations_dossier}</p>
                              </details>
                            )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="fiche-client-vide">Aucune location terminée.</p>}
          </section>
        </>
      )}
    </div>
  );
}

export default function FicheClientPage() {
  const { rentalId = '' } = useParams();
  return <FicheClientVerifiee key={rentalId} id={rentalId} />;
}
