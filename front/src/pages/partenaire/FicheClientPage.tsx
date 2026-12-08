import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { consulterFicheClient, type FicheClient } from '../../features/reservations/demandesPartenaire.api';
import { EnteteDemandes, VerificationDemande } from '../../features/reservations/InterfaceDemandes';

function FicheClientVerifiee({ id }: { id: string }) {
  const [fiche, setFiche] = useState<FicheClient>();
  const retour = `/partner/demandes/${id}`;
  const navigate = useNavigate();

  return <div className="ws-page">
    <EnteteDemandes titre="Fiche client" retour={retour} libelle="Retour à la demande" />
    {!fiche ? <VerificationDemande id={id} action="voir_fiche_client" fenetre={false} annuler={() => navigate(retour)}
      confirmer={async (verificationId, code) => setFiche(await consulterFicheClient(id, verificationId, code))} />
      : <>
        <section className="ws-panel">
          <h2>{fiche.surnom}</h2>
          <p>{fiche.note_moyenne == null ? 'Aucune note' : `Note moyenne · ${fiche.note_moyenne.toLocaleString('fr-MA')} / 5`}</p>
        </section>
        <section className="ws-panel">
          <h2>Avis publiés</h2>
          {fiche.avis.length ? <ul className="demandes-avis">
            {fiche.avis.map(avis => <li key={avis.id}><strong>{avis.auteur} · {avis.note} / 5</strong><p>{avis.commentaire}</p></li>)}
          </ul> : <p className="ws-empty">Aucun avis.</p>}
        </section>
        <section className="ws-panel">
          <h2>Équipements déjà loués</h2>
          {fiche.equipements_loues.length ? <ul className="demandes-equipements">
            {fiche.equipements_loues.map(equipement => <li className="ws-panel demande-carte" key={equipement.id}>
              <h3>{equipement.nom}</h3>
              {equipement.url_fiche && /^\/(?!\/)[^\\]*$/.test(equipement.url_fiche)
                ? <Link className="ws-btn" to={equipement.url_fiche}>Ouvrir la fiche</Link>
                : equipement.informations_dossier && <details>
                    <summary>Informations conservées dans le dossier</summary>
                    <p>{equipement.informations_dossier}</p>
                  </details>}
            </li>)}
          </ul> : <p className="ws-empty">Aucun équipement loué.</p>}
        </section>
      </>}
  </div>;
}

export default function FicheClientPage() {
  const { rentalId = '' } = useParams();
  return <FicheClientVerifiee key={rentalId} id={rentalId} />;
}
