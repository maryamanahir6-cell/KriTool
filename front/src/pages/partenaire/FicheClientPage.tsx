import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { consulterFicheClient } from '../../features/reservations/demandesPartenaire.api';
import {
  dateDemande,
  EnteteDemandes,
} from '../../features/reservations/InterfaceDemandes';

function FicheClientVerifiee({ id }: { id: string }) {
  const [fiche, setFiche] = useState<Awaited<ReturnType<typeof consulterFicheClient>>>();
  const [erreur, setErreur] = useState('');
  const avisPublies = fiche?.avis ?? [];
  const retour = `/partner/demandes/${id}`;

  useEffect(() => {
    let actif = true;
    consulterFicheClient(id)
      .then(valeur => {
        if (actif) setFiche(valeur);
      })
      .catch(cause => {
        if (actif) setErreur(cause instanceof Error ? cause.message : 'Impossible de charger la fiche client.');
      });
    return () => { actif = false; };
  }, [id]);

  return (
    <div className="ws-page">
      <EnteteDemandes titre="Fiche client" retour={retour} libelle="Retour à la demande" />

      {erreur && <p className="ws-error" role="alert">{erreur}</p>}
      {!fiche && !erreur && <p role="status">Chargement…</p>}
      {fiche && (
        <>
          <section className="ws-panel">
            <h2>{fiche.surnom}</h2>
            <p>
              {fiche.note_moyenne == null
                ? 'Aucune note'
                : `Note moyenne · ${Number(fiche.note_moyenne).toLocaleString('fr-MA')} / 5`}
            </p>
          </section>

          <section className="ws-panel">
            <h2>Avis publiés ({fiche.nombre_avis ?? avisPublies.length})</h2>
            {avisPublies.length ? (
              <ul className="demandes-avis">
                {avisPublies.map((avis, index) => (
                  <li key={`${avis.date_reponse ?? 'avis'}-${index}`}>
                    <strong>{avis.note_personne} / 5</strong>
                    {avis.commentaire && <p>{avis.commentaire}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ws-empty">{fiche.message ?? 'Aucun avis.'}</p>
            )}
          </section>

          <section className="ws-panel">
            <h2>Équipements déjà loués</h2>
            {fiche.historique.length ? (
              <ul className="demandes-equipements">
                {fiche.historique.map(equipement => (
                  <li className="ws-panel demande-carte" key={equipement.id}>
                    <h3>{equipement.nom ?? equipement.objet_nom ?? 'Équipement loué'}</h3>
                    {equipement.date_debut && equipement.date_fin && (
                      <p>Du {dateDemande(equipement.date_debut)} au {dateDemande(equipement.date_fin)}</p>
                    )}
                    {equipement.url_fiche && /^\/(?!\/)[^\\]*$/.test(equipement.url_fiche) ? (
                      <Link className="ws-btn" to={equipement.url_fiche}>
                        Ouvrir la fiche
                      </Link>
                    ) : (
                      equipement.informations_dossier && (
                        <details>
                          <summary>Informations conservées dans le dossier</summary>
                          <p>{equipement.informations_dossier}</p>
                        </details>
                      )
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ws-empty">Aucun équipement loué.</p>
            )}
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